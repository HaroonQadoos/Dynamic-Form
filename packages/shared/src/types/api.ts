import type { Field } from '../schemas/fields';
import type { Section } from '../schemas/form-definition';
import type { FormSettings } from '../schemas/settings';
import type { Answers } from './answers';

export type FormStatus = 'draft' | 'published' | 'closed';

/** super_admin builds global templates and manages doctors; doctors own forms and their responses. */
export type Role = 'super_admin' | 'doctor';

export interface Me {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export interface DoctorRecord {
  id: string;
  email: string;
  name: string;
  disabled: boolean;
  formCount: number;
  createdAt: string;
}

/** Uniform error body for every 4xx response. */
export interface ApiErrorBody {
  statusCode: number;
  message: string;
  errors: Record<string, string[]>;
}

export interface FormSummary {
  id: string;
  slug: string;
  title: string;
  description?: string;
  status: FormStatus;
  currentVersion: number | null;
  /** Global template (super admin); published = available to doctors. */
  isTemplate: boolean;
  /** Doctor who owns it (shown to the super admin). */
  ownerName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminForm extends FormSummary {
  draft: { fields: Field[]; sections?: Section[]; settings: FormSettings };
  /** True when the draft (or title/description) differs from the live version, or nothing is published yet. */
  hasUnpublishedChanges: boolean;
  /** False for read-only views: super admin looking at a doctor's form, doctor previewing a template. */
  canEdit: boolean;
}

export interface PublicForm {
  slug: string;
  title: string;
  description?: string;
  version: number;
  fields: Field[];
  sections?: Section[];
  settings: Pick<FormSettings, 'confirmationMessage'>;
}

export interface SubmissionRecord {
  id: string;
  formVersion: number;
  patient?: string;
  answers: Answers;
  submittedAt: string;
}

/** One response plus the exact form version it was answered against. */
export interface SubmissionDetail {
  submission: SubmissionRecord;
  title: string;
  fields: Field[];
  sections: Section[];
}

export interface InviteRecord {
  id: string;
  patient: string;
  token: string;
  createdAt: string;
  usedAt: string | null;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

/** Returned by draft save / publish; warnings are non-blocking. */
export interface SaveResult<T> {
  data: T;
  warnings: string[];
}

/** Hidden input bots tend to fill; a non-empty value makes the API drop the submission silently. */
export const HONEYPOT_FIELD = 'company_website';

export interface SubmitBody {
  answers: Record<string, unknown>;
  /** Invite token from a patient link; the server fills in the patient name from it. */
  invite?: string;
  [HONEYPOT_FIELD]?: string;
}

export interface SubmitResult {
  id: string;
  confirmationMessage: string;
}

/** Result of a patient image upload; the id goes into the answer as `<img data-upload="id">`. */
export interface UploadResult {
  id: string;
}
