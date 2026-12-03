import { z } from 'zod';
import type { Field } from '../schemas/fields';
import type { Answers } from '../types/answers';
import { buildAnswerSchema, type AnswerSchemaOptions } from './answer-schemas';
import { normalizeAnswers } from './normalize';
import { evaluateVisibility } from './visibility';

export const REQUIRED_MESSAGE = 'This question is required';

// shortcut: "today" is the local date of whoever validates (browser or server); pass `today` to pin a timezone.
const localToday = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const required = (inner: z.ZodType) =>
  z.custom<unknown>((v) => v !== undefined, { message: REQUIRED_MESSAGE, abort: true }).pipe(inner);

/**
 * Strict object schema for normalized answers. Visible + required fields must be answered;
 * everything else is optional. Hidden fields are optional here and stripped by validateSubmission.
 */
export const buildSubmissionSchema = (
  fields: readonly Field[],
  visibleKeys: ReadonlySet<string>,
  opts: Partial<AnswerSchemaOptions> = {},
) => {
  const options = { today: opts.today ?? localToday() };
  const shape = Object.fromEntries(
    fields.map((f) => {
      const inner = buildAnswerSchema(f, options);
      return [f.key, f.required && visibleKeys.has(f.key) ? required(inner) : inner.optional()];
    }),
  );
  return z.strictObject(shape, { error: (iss) => (iss.code === 'unrecognized_keys' ? 'Unknown question' : undefined) });
};

export type ValidationResult =
  | { success: true; data: Answers; visibleKeys: Set<string> }
  | { success: false; errors: Record<string, string[]> };

/** Groups Zod issues by their top-level key (the field key); unknown keys get their own entry. */
export const issuesToErrors = (issues: readonly z.core.$ZodIssue[]): Record<string, string[]> => {
  const errors: Record<string, string[]> = {};
  const add = (key: string, message: string) => {
    const list = (errors[key] ??= []);
    if (!list.includes(message)) list.push(message);
  };
  for (const issue of issues) {
    if (issue.code === 'unrecognized_keys') issue.keys.forEach((k) => add(k, 'Unknown question'));
    else add(String(issue.path[0] ?? '_form'), issue.message);
  }
  return errors;
};

/** Removes answers for fields that are hidden. Unknown keys are kept so the strict schema rejects them. */
export const stripHiddenAnswers = (
  fields: readonly Field[],
  answers: Record<string, unknown>,
  visibleKeys: ReadonlySet<string>,
): Record<string, unknown> => {
  const hidden = new Set(fields.filter((f) => !visibleKeys.has(f.key)).map((f) => f.key));
  return Object.fromEntries(Object.entries(answers).filter(([k]) => !hidden.has(k)));
};

/** Two-pass validation: visibility on the raw answers, then the strict schema on visible answers. */
export const validateSubmission = (
  fields: readonly Field[],
  rawAnswers: Record<string, unknown>,
  opts: Partial<AnswerSchemaOptions> = {},
): ValidationResult => {
  const answers = normalizeAnswers(rawAnswers);
  const visibleKeys = evaluateVisibility(fields, answers);
  const result = buildSubmissionSchema(fields, visibleKeys, opts).safeParse(
    stripHiddenAnswers(fields, answers, visibleKeys),
  );
  if (!result.success) return { success: false, errors: issuesToErrors(result.error.issues) };
  return { success: true, data: result.data as Answers, visibleKeys };
};
