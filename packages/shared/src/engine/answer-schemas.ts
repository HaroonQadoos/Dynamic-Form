import { z } from 'zod';
import { DATE_REGEX, TIME_REGEX } from '../schemas/common';
import type { Field, FieldOf, Pattern } from '../schemas/fields';
import { UPLOAD_ID_REGEX, richTextToPlain } from './rich-text';

export interface AnswerSchemaOptions {
  /** Today's date as YYYY-MM-DD, used by disallowPast / disallowFuture. */
  today: string;
}

const PRESETS: Record<Exclude<Pattern['preset'], 'custom'>, { test: (s: string) => boolean; message: string }> = {
  email: { test: (s) => z.email().safeParse(s).success, message: 'Enter a valid email address' },
  phone: { test: (s) => /^\+?[0-9\s\-().]{7,20}$/.test(s), message: 'Enter a valid phone number' },
  url: { test: (s) => z.url({ protocol: /^https?$/ }).safeParse(s).success, message: 'Enter a valid URL' },
  number: { test: (s) => /^-?\d+(\.\d+)?$/.test(s), message: 'Enter a number' },
};

/** Lengths count visible text, so rich-text formatting is free; raw HTML gets a generous hard cap. */
const text = (f: { minLength?: number; maxLength: number }) => {
  let s = z
    .string('Answer must be text')
    .max(f.maxLength * 10 + 1000, 'Answer is too long')
    .refine((v) => richTextToPlain(v).length <= f.maxLength, `Must be at most ${f.maxLength} characters`);
  if (f.minLength) s = s.refine((v) => richTextToPlain(v).length >= f.minLength!, `Must be at least ${f.minLength} characters`);
  return s;
};

const shortAnswer = (f: FieldOf<'short_answer'>) => {
  const { pattern } = f;
  if (!pattern) return text(f);
  if (pattern.preset === 'custom') {
    const re = new RegExp(pattern.regex);
    return text(f).refine((s) => re.test(richTextToPlain(s)), f.patternMessage ?? 'Answer does not match the required format');
  }
  const preset = PRESETS[pattern.preset];
  return text(f).refine((s) => preset.test(richTextToPlain(s)), f.patternMessage ?? preset.message);
};

const choice = (values: string[], allowOther = false) =>
  z
    .string('Choose one of the options')
    .refine(
      (v) => values.includes(v) || (allowOther && v.startsWith('other:') && v.slice(6).trim() !== ''),
      'Choose one of the options',
    );

const checkboxes = (f: FieldOf<'checkboxes'>) => {
  const values = f.options.map((o) => o.value);
  let s = z
    .array(z.string(), 'Select from the options')
    .refine((a) => a.every((v) => values.includes(v)), 'Select from the options')
    .refine((a) => new Set(a).size === a.length, 'Each option can be selected once');
  if (f.minSelected) s = s.refine((a) => a.length >= f.minSelected!, `Select at least ${f.minSelected}`);
  if (f.maxSelected) s = s.refine((a) => a.length <= f.maxSelected!, `Select at most ${f.maxSelected}`);
  return s;
};

const rating = (f: FieldOf<'rating'>) =>
  z
    .number('Choose a rating')
    .int('Choose a rating')
    .min(1, `Rating must be between 1 and ${f.max}`)
    .max(f.max, `Rating must be between 1 and ${f.max}`);

const grid = <V extends z.ZodType>(f: FieldOf<'mc_grid' | 'checkbox_grid'>, cell: V) => {
  const rowIds = f.rows.map((r) => r.id);
  return z
    .record(z.string(), cell, 'Invalid grid answer')
    .refine((g) => Object.keys(g).every((k) => rowIds.includes(k)), 'Answer contains an unknown row')
    .refine((g) => !f.requireEachRow || rowIds.every((id) => g[id] !== undefined), 'Answer every row');
};

const gridColumns = (f: FieldOf<'mc_grid' | 'checkbox_grid'>) => {
  const columnIds = f.columns.map((c) => c.id);
  return z.string().refine((c) => columnIds.includes(c), 'Choose a valid column');
};

const date = (f: FieldOf<'date'>, { today }: AnswerSchemaOptions) => {
  let s = z
    .string('Enter a date')
    .regex(DATE_REGEX, 'Enter a valid date (YYYY-MM-DD)')
    .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Enter a valid date (YYYY-MM-DD)');
  if (f.minDate) s = s.refine((v) => v >= f.minDate!, `Date must be on or after ${f.minDate}`);
  if (f.maxDate) s = s.refine((v) => v <= f.maxDate!, `Date must be on or before ${f.maxDate}`);
  if (f.disallowPast) s = s.refine((v) => v >= today, 'Date cannot be in the past');
  if (f.disallowFuture) s = s.refine((v) => v <= today, 'Date cannot be in the future');
  return s;
};

const time = (f: FieldOf<'time'>) => {
  let s = z.string('Enter a time').regex(TIME_REGEX, 'Enter a valid time (HH:mm)');
  if (f.minTime) s = s.refine((v) => v >= f.minTime!, `Time must be at or after ${f.minTime}`);
  if (f.maxTime) s = s.refine((v) => v <= f.maxTime!, `Time must be at or before ${f.maxTime}`);
  return s;
};

const files = (f: FieldOf<'file_upload'>) =>
  z
    .array(z.object({ id: z.string().regex(UPLOAD_ID_REGEX, 'Upload the file again'), name: z.string().min(1).max(200) }), 'Upload a file')
    .max(f.maxFiles, `Upload at most ${f.maxFiles} file${f.maxFiles > 1 ? 's' : ''}`)
    .refine((a) => new Set(a.map((x) => x.id)).size === a.length, 'Each file can be added once');

/** Schema for a non-empty answer to `field`. Required/optional handling lives in buildSubmissionSchema. */
export const buildAnswerSchema = (field: Field, opts: AnswerSchemaOptions): z.ZodType => {
  switch (field.type) {
    case 'short_answer':
      return shortAnswer(field);
    case 'paragraph':
      return text(field);
    case 'multiple_choice':
      return choice(field.options.map((o) => o.value), field.allowOther);
    case 'dropdown':
      return choice(field.options.map((o) => o.value));
    case 'checkboxes':
      return checkboxes(field);
    case 'rating':
      return rating(field);
    case 'mc_grid':
      return grid(field, gridColumns(field));
    case 'checkbox_grid':
      return grid(field, z.array(gridColumns(field)).refine((a) => new Set(a).size === a.length, 'Duplicate column'));
    case 'date':
      return date(field, opts);
    case 'time':
      return time(field);
    case 'file_upload':
      return files(field);
  }
};
