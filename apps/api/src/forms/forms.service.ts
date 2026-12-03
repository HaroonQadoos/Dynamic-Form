import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  formDefinitionSchema,
  formSettingsSchema,
  issuesByPath,
  type AdminForm,
  type DraftUpdate,
  type Field,
  type FormSummary,
  type Paginated,
  type PublicForm,
  type SaveResult,
} from '@dynamic-form/shared';
import { Types, type Model } from 'mongoose';
import type { Actor } from '../auth/jwt-auth.guard.js';
import { User } from '../auth/user.schema.js';
import { validationFailed } from '../common/validation-errors.js';
import { FormEngineService } from '../form-engine/form-engine.service.js';
import { Submission } from '../submissions/submission.schema.js';
import type { CreateFormDto } from './dto/create-form.dto.js';
import { draftDiffers, toAdminForm, toPublicForm, toSummary } from './form.mapper.js';
import { FormVersion } from './schemas/form-version.schema.js';
import { Form, type FormDocument } from './schemas/form.schema.js';
import { doctorPrefix, slugFromTitle } from './slug.js';

const NOT_DELETED = { deletedAt: null };
const NOT_TEMPLATE = { isTemplate: { $ne: true } };

/** read: view it; edit: change/publish/close/delete; responses: invites, answers, files (owner doctor only). */
export type Access = 'read' | 'edit' | 'responses';
/** mine: doctor's forms or super admin's templates; templates: global templates; doctors: every doctor form (super admin). */
export type ListScope = 'mine' | 'templates' | 'doctors';

@Injectable()
export class FormsService {
  constructor(
    @InjectModel(Form.name) private readonly forms: Model<Form>,
    @InjectModel(FormVersion.name) private readonly versions: Model<FormVersion>,
    @InjectModel(Submission.name) private readonly submissions: Model<Submission>,
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly engine: FormEngineService,
  ) {}

  /** Super admins create templates (or patient forms with `template: false`), doctors create their own forms. */
  async create(dto: CreateFormDto, actor: Actor): Promise<AdminForm> {
    const isTemplate = actor.role === 'super_admin' && dto.template !== false;
    // Patient links start with the owner's name: /f/dr-haroon-blood-test-3f9a. Templates are never public.
    const slug = dto.slug ?? slugFromTitle(dto.title, isTemplate ? '' : await this.ownerPrefix(actor));
    if (await this.forms.exists({ slug })) throw new ConflictException('Slug is already taken');
    const form = await this.forms.create({
      slug,
      title: dto.title,
      description: dto.description,
      draft: { fields: [], sections: [], settings: formSettingsSchema.parse({}) },
      createdBy: new Types.ObjectId(actor.sub),
      isTemplate,
    });
    return toAdminForm(form, null);
  }

  /** A doctor's own, independent copy of a published template (its live version). */
  async copyTemplate(id: string, actor: Actor): Promise<AdminForm> {
    const template = await this.findById(id);
    if (!template.isTemplate || !this.can(template, actor, 'read')) throw new NotFoundException('Template not found');
    const live = await this.versions.findOne({ formId: template._id, version: template.currentVersion }).lean();
    if (!live) throw new NotFoundException('Template not found');
    const form = await this.forms.create({
      slug: slugFromTitle(live.title, await this.ownerPrefix(actor)),
      title: live.title,
      description: live.description,
      draft: { fields: live.fields, sections: live.sections ?? [], settings: live.settings },
      createdBy: new Types.ObjectId(actor.sub),
      templateId: template._id,
    });
    return toAdminForm(form, null);
  }

  async list(actor: Actor, scope: ListScope, page: number, limit: number): Promise<Paginated<FormSummary>> {
    const filter = this.listFilter(actor, scope);
    const [docs, total] = await Promise.all([
      this.forms
        .find(filter)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      this.forms.countDocuments(filter),
    ]);
    const owners = scope === 'doctors' ? await this.ownerNames(docs.map((d) => d.createdBy)) : null;
    return { items: docs.map((d) => toSummary(d, owners?.get(String(d.createdBy)))), total, page, limit };
  }

  private listFilter(actor: Actor, scope: ListScope) {
    if (actor.role === 'super_admin') return { ...NOT_DELETED, ...(scope === 'doctors' ? NOT_TEMPLATE : { isTemplate: true }) };
    if (scope === 'doctors') throw new ForbiddenException('Not allowed for your role');
    if (scope === 'templates') return { ...NOT_DELETED, isTemplate: true, status: 'published' as const };
    return { ...NOT_DELETED, ...NOT_TEMPLATE, createdBy: new Types.ObjectId(actor.sub) };
  }

  private async ownerPrefix(actor: Actor): Promise<string> {
    const user = await this.users.findById(actor.sub).select('name email').lean();
    return doctorPrefix(user?.name || actor.email.split('@')[0] || '');
  }

  private async ownerNames(ids: (Types.ObjectId | undefined)[]): Promise<Map<string, string>> {
    const users = await this.users
      .find({ _id: { $in: ids.filter(Boolean) } })
      .select('name email')
      .lean();
    return new Map(users.map((u) => [String(u._id), u.name || u.email]));
  }

  async get(id: string, actor: Actor): Promise<AdminForm> {
    const form = await this.findFor(id, actor, 'read');
    const canEdit = this.can(form, actor, 'edit');
    const live = form.currentVersion ? await this.versions.findOne({ formId: form._id, version: form.currentVersion }).lean() : null;
    const owner = actor.role === 'super_admin' && !form.isTemplate ? (await this.ownerNames([form.createdBy])).get(String(form.createdBy)) : undefined;
    // Doctors previewing a template see what is published, never the super admin's unpublished draft.
    if (form.isTemplate && !canEdit && live) {
      form.set({ title: live.title, description: live.description, draft: { fields: live.fields, sections: live.sections ?? [], settings: live.settings } });
    }
    return toAdminForm(form, live, canEdit, owner);
  }

  /** Admin view of a form, compared against its live version (callers have edit access). */
  private async toAdmin(form: FormDocument): Promise<AdminForm> {
    const live = form.currentVersion ? await this.versions.findOne({ formId: form._id, version: form.currentVersion }).lean() : null;
    return toAdminForm(form, live);
  }

  /** Super admin can do anything; doctors only their own forms, plus reading published templates. */
  private can(form: FormDocument, actor: Actor, access: Access): boolean {
    if (actor.role === 'super_admin') return true;
    const own = actor.role === 'doctor' && !form.isTemplate && String(form.createdBy) === actor.sub;
    if (access === 'responses') return own;
    if (access === 'edit') return own;
    return own || (!!form.isTemplate && form.status === 'published');
  }

  /** The form if the actor may do `access` on it: 403 when they can only look at it, 404 when they can't see it at all. */
  async findFor(id: string, actor: Actor, access: Access): Promise<FormDocument> {
    const form = await this.findById(id);
    if (this.can(form, actor, access)) return form;
    if (this.can(form, actor, 'read'))
      throw new ForbiddenException(access === 'responses' ? 'Only the form owner can see its responses' : 'This form is read-only for you');
    throw new NotFoundException('Form not found');
  }

  async findById(id: string): Promise<FormDocument> {
    const form = await this.forms.findOne({ _id: id, ...NOT_DELETED });
    if (!form) throw new NotFoundException('Form not found');
    return form;
  }

  async saveDraft(id: string, actor: Actor, body: DraftUpdate): Promise<SaveResult<AdminForm>> {
    const form = await this.findFor(id, actor, 'edit');
    const { title, description, fields, sections, settings } = body;
    form.set({ draft: { fields, sections, settings }, ...(title !== undefined && { title }), ...(description !== undefined && { description }) });
    await form.save();
    return { data: await this.toAdmin(form), warnings: await this.keyWarnings(form, fields) };
  }

  /** Validates the whole draft, snapshots it as the next version and makes it live. */
  async publish(id: string, actor: Actor): Promise<SaveResult<AdminForm>> {
    const form = await this.findFor(id, actor, 'edit');
    const parsed = formDefinitionSchema.safeParse(form.draft);
    if (!parsed.success) throw validationFailed(issuesByPath(parsed.error.issues));
    const warnings = await this.keyWarnings(form, parsed.data.fields);
    const live = form.currentVersion ? await this.versions.findOne({ formId: form._id, version: form.currentVersion }).lean() : null;
    if (live && !draftDiffers(form, live)) {
      // Nothing new to freeze: just (re)open the live version instead of making an identical copy.
      if (form.status !== 'published') await form.set({ status: 'published' }).save();
      return { data: toAdminForm(form, live), warnings };
    }
    const version = (form.currentVersion ?? 0) + 1;
    await this.versions.create({
      formId: form._id,
      version,
      title: form.title,
      description: form.description,
      fields: parsed.data.fields,
      sections: parsed.data.sections,
      settings: parsed.data.settings,
      publishedAt: new Date(),
    });
    form.set({ currentVersion: version, status: 'published' });
    await form.save();
    return { data: await this.toAdmin(form), warnings };
  }

  async close(id: string, actor: Actor): Promise<AdminForm> {
    const form = await this.findFor(id, actor, 'edit');
    form.set({ status: 'closed' });
    await form.save();
    return this.toAdmin(form);
  }

  async remove(id: string, actor: Actor): Promise<void> {
    const form = await this.findFor(id, actor, 'edit');
    form.set({ deletedAt: new Date() });
    await form.save();
  }

  async getPublic(slug: string): Promise<PublicForm> {
    const { form, version } = await this.findLiveVersion(slug);
    if (form.status === 'closed') throw new NotFoundException('Form not found');
    return toPublicForm(form.slug, version);
  }

  /** The published snapshot behind a slug. Closed forms are found too, so callers can return 403 instead of 404. */
  async findLiveVersion(slug: string): Promise<{ form: FormDocument; version: FormVersion }> {
    const form = await this.forms.findOne({ slug, ...NOT_DELETED, ...NOT_TEMPLATE });
    if (!form || form.status === 'draft' || form.currentVersion === null) throw new NotFoundException('Form not found');
    const version = await this.versions.findOne({ formId: form._id, version: form.currentVersion }).lean();
    if (!version) throw new NotFoundException('Form not found');
    return { form, version };
  }

  async listVersions(formId: Types.ObjectId): Promise<FormVersion[]> {
    return this.versions.find({ formId }).sort({ version: -1 }).lean();
  }

  assertAccepting(form: FormDocument, version: FormVersion): void {
    const { acceptingResponses, closeAt } = version.settings;
    if (form.status === 'closed' || !acceptingResponses || (closeAt && new Date(closeAt) <= new Date())) {
      throw new ForbiddenException('This form is no longer accepting responses');
    }
  }

  /** Only warns once real answers exist under the old keys. */
  private async keyWarnings(form: FormDocument, nextFields: Field[]): Promise<string[]> {
    if (form.currentVersion === null || !(await this.submissions.exists({ formId: form._id }))) return [];
    const latest = await this.versions.findOne({ formId: form._id, version: form.currentVersion }).lean();
    return latest ? this.engine.keyChangeWarnings(latest.fields, nextFields) : [];
  }
}
