import { ConflictException, GoneException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  HONEYPOT_FIELD,
  MAX_IMAGES_PER_ANSWER,
  uploadIdsIn,
  type Field,
  type FileAnswer,
  type InviteRecord,
  type Paginated,
  type SubmissionDetail,
  type SubmissionRecord,
  type SubmitResult,
} from '@dynamic-form/shared';
import { createHash, randomBytes } from 'node:crypto';
import { Types, type Model } from 'mongoose';
import { sanitizeAnswers } from '../common/sanitize.js';
import { validationFailed } from '../common/validation-errors.js';
import { config } from '../config.js';
import { FormEngineService } from '../form-engine/form-engine.service.js';
import type { Actor } from '../auth/jwt-auth.guard.js';
import { FormsService } from '../forms/forms.service.js';
import { buildCsv } from './csv-export.js';
import type { SubmitBodyParsed } from './submit-body.schema.js';
import { Invite, type InviteDocument } from './invite.schema.js';
import { Submission, type SubmissionDocument } from './submission.schema.js';
import { UploadsService } from './uploads.service.js';

export interface ClientInfo {
  ip: string;
  userAgent?: string;
}

const toRecord = (s: SubmissionDocument): SubmissionRecord => ({
  id: s.id,
  formVersion: s.formVersion,
  patient: s.patient,
  answers: s.answers,
  submittedAt: s.createdAt.toISOString(),
});

const toInvite = (i: InviteDocument): InviteRecord => ({
  id: i.id,
  patient: i.patient,
  token: i.token,
  createdAt: i.createdAt.toISOString(),
  usedAt: i.usedAt?.toISOString() ?? null,
});

const INVALID_INVITE = 'This link is invalid or has already been used';

@Injectable()
export class SubmissionsService {
  constructor(
    @InjectModel(Submission.name) private readonly submissions: Model<Submission>,
    @InjectModel(Invite.name) private readonly invites: Model<Invite>,
    private readonly forms: FormsService,
    private readonly engine: FormEngineService,
    private readonly uploads: UploadsService,
  ) {}

  async submit(slug: string, body: SubmitBodyParsed, client: ClientInfo): Promise<SubmitResult> {
    const { form, version } = await this.forms.findLiveVersion(slug);
    this.forms.assertAccepting(form, version);
    const confirmationMessage = version.settings.confirmationMessage;
    // Bots get a normal-looking success and nothing is stored.
    if (body[HONEYPOT_FIELD]) return { id: new Types.ObjectId().toString(), confirmationMessage };

    // Check the invite before anything else; it is only spent once the answers are valid.
    if (body.invite && !(await this.invites.exists({ token: body.invite, formId: form._id, usedAt: null }))) {
      throw new GoneException(INVALID_INVITE);
    }

    const ipHash = createHash('sha256').update(`${config().ipHashSalt}:${client.ip}`).digest('hex');
    if (version.settings.limitOneResponsePerUser && (await this.submissions.exists({ formId: form._id, 'meta.ipHash': ipHash }))) {
      throw new ConflictException('You have already responded to this form');
    }

    const result = this.engine.validateSubmission(version.fields, sanitizeAnswers(body.answers as Record<string, unknown>, version.fields));
    if (!result.success) throw validationFailed(result.errors);
    const fileIds = await this.checkUploads(form._id, version.fields, result.data);

    // Atomic claim: two submits racing on one link cannot both win.
    const invite = body.invite ? await this.invites.findOneAndUpdate({ token: body.invite, formId: form._id, usedAt: null }, { usedAt: new Date() }) : null;
    if (body.invite && !invite) throw new GoneException(INVALID_INVITE);

    const saved = await this.submissions.create({
      formId: form._id,
      formVersion: version.version,
      patient: invite?.patient,
      answers: result.data,
      meta: { ipHash, userAgent: client.userAgent?.slice(0, 500), submittedAt: new Date() },
    });
    await this.uploads.claim(fileIds, saved._id);
    return { id: saved.id, confirmationMessage };
  }

  /**
   * Every uploaded file in the answers (images in rich text, file upload items) must be a fresh upload
   * to this form for that same question. File names are replaced with the stored ones. Returns ids to claim.
   */
  private async checkUploads(formId: Types.ObjectId, fields: readonly Field[], answers: Record<string, unknown>): Promise<string[]> {
    const fileKeys = new Set(fields.filter((f) => f.type === 'file_upload').map((f) => f.key));
    const perKey = Object.entries(answers).map(([k, v]) => {
      if (fileKeys.has(k) && Array.isArray(v)) return [k, (v as FileAnswer[]).map((x) => x.id)] as const;
      return [k, typeof v === 'string' ? uploadIdsIn(v) : []] as const;
    });
    const ids = perKey.flatMap(([, list]) => list);
    const found = await this.uploads.findClaimable(formId, ids);
    const errors: Record<string, string[]> = {};
    for (const [key, list] of perKey) {
      if (!fileKeys.has(key) && list.length > MAX_IMAGES_PER_ANSWER) errors[key] = [`Add at most ${MAX_IMAGES_PER_ANSWER} images`];
      else if (new Set(list).size !== list.length || list.some((id) => found.get(id)?.fieldKey !== key)) {
        errors[key] = ['A file expired or failed to upload; remove it and add it again'];
      }
    }
    if (Object.keys(errors).length) throw validationFailed(errors);
    for (const key of fileKeys) {
      const items = answers[key] as FileAnswer[] | undefined;
      if (items) answers[key] = items.map((x) => ({ id: x.id, name: found.get(x.id)!.name }));
    }
    return ids;
  }

  async createInvite(formId: string, actor: Actor, patient: string): Promise<InviteRecord> {
    await this.forms.findFor(formId, actor, 'responses');
    const invite = await this.invites.create({ formId: new Types.ObjectId(formId), patient, token: randomBytes(18).toString('base64url') });
    return toInvite(invite);
  }

  async listInvites(formId: string, actor: Actor): Promise<InviteRecord[]> {
    await this.forms.findFor(formId, actor, 'responses');
    const docs = await this.invites
      .find({ formId: new Types.ObjectId(formId) })
      .sort({ createdAt: -1 })
      .limit(200);
    return docs.map(toInvite);
  }

  /** Lets the public page greet the patient, or say the link is dead before they fill anything in. */
  async checkInvite(slug: string, token: string): Promise<{ patient: string }> {
    const { form } = await this.forms.findLiveVersion(slug);
    const invite = await this.invites.findOne({ token, formId: form._id, usedAt: null });
    if (!invite) throw new GoneException(INVALID_INVITE);
    return { patient: invite.patient };
  }

  async getOne(formId: string, actor: Actor, submissionId: string): Promise<SubmissionDetail> {
    const form = await this.forms.findFor(formId, actor, 'responses');
    const sub = await this.submissions.findOne({ _id: submissionId, formId: form._id });
    if (!sub) throw new NotFoundException('Response not found');
    const version = (await this.forms.listVersions(form._id)).find((v) => v.version === sub.formVersion);
    if (!version) throw new NotFoundException('Form version not found');
    return { submission: toRecord(sub), title: version.title, fields: version.fields, sections: version.sections ?? [] };
  }

  async list(formId: string, actor: Actor, page: number, limit: number, version?: number): Promise<Paginated<SubmissionRecord>> {
    await this.forms.findFor(formId, actor, 'responses');
    const filter = { formId: new Types.ObjectId(formId), ...(version && { formVersion: version }) };
    const [docs, total] = await Promise.all([
      this.submissions
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      this.submissions.countDocuments(filter),
    ]);
    return { items: docs.map(toRecord), total, page, limit };
  }

  // shortcut: builds the whole CSV in memory; switch to a cursor + stream past ~50k responses.
  async exportCsv(formId: string, actor: Actor): Promise<{ filename: string; csv: string }> {
    const form = await this.forms.findFor(formId, actor, 'responses');
    const [versions, rows] = await Promise.all([this.forms.listVersions(form._id), this.submissions.find({ formId: form._id }).sort({ createdAt: 1 }).lean()]);
    return { filename: `${form.slug}-responses.csv`, csv: buildCsv(versions, rows) };
  }
}
