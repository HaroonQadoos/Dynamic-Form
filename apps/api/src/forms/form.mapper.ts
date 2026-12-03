import { formDefinitionSchema, type AdminForm, type FormSummary, type PublicForm } from '@dynamic-form/shared';
import type { FormDocument } from './schemas/form.schema.js';
import type { FormVersion } from './schemas/form-version.schema.js';

export const toSummary = (form: FormDocument, ownerName?: string): FormSummary => ({
  ...(ownerName !== undefined && { ownerName }),
  id: form.id,
  slug: form.slug,
  title: form.title,
  description: form.description,
  status: form.status,
  currentVersion: form.currentVersion,
  isTemplate: !!form.isTemplate,
  createdAt: form.createdAt.toISOString(),
  updatedAt: form.updatedAt.toISOString(),
});

export const toAdminForm = (form: FormDocument, live: FormVersion | null, canEdit = true, ownerName?: string): AdminForm => ({
  ...toSummary(form, ownerName),
  canEdit,
  draft: form.draft,
  hasUnpublishedChanges: draftDiffers(form, live),
});

/** True when publishing would freeze something different from the live version. */
export const draftDiffers = (form: FormDocument, live: FormVersion | null): boolean =>
  !live || isChanged(snapshot(form.title, form.description, form.draft), snapshot(live.title, live.description, live));

/** An invalid draft (null) never matches what is published. */
const isChanged = (draft: string | null, live: string | null) => draft === null || draft !== live;

/** Comparable text of what a publish would freeze: defaults applied, object keys sorted. */
const snapshot = (title: string, description: string | undefined, def: unknown): string | null => {
  const parsed = formDefinitionSchema.safeParse(def);
  if (!parsed.success) return null;
  const sortKeys = (_: string, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v;
  return JSON.stringify({ title, description: description ?? '', ...parsed.data }, sortKeys);
};

export const toPublicForm = (slug: string, version: FormVersion): PublicForm => ({
  slug,
  title: version.title,
  description: version.description,
  version: version.version,
  fields: version.fields,
  sections: version.sections ?? [],
  settings: { confirmationMessage: version.settings.confirmationMessage },
});
