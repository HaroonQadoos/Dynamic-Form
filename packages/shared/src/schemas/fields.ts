import { z } from 'zod';
import {
  dateStringSchema,
  fieldKeySchema,
  gridItemsSchema,
  itemIdSchema,
  optionsSchema,
  timeStringSchema,
} from './common';
import { conditionGroupSchema } from './conditions';
import { IMAGE_MIME_TYPES } from '../engine/rich-text';

export const FIELD_TYPES = [
  'short_answer',
  'paragraph',
  'multiple_choice',
  'checkboxes',
  'dropdown',
  'rating',
  'mc_grid',
  'checkbox_grid',
  'date',
  'time',
  'file_upload',
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

const base = {
  id: z.uuid('Field id must be a uuid'),
  key: fieldKeySchema,
  label: z.string().trim().min(1, 'Question label is required').max(500),
  description: z.string().trim().max(2000).optional(),
  required: z.boolean().default(false),
  order: z.number().int().min(0),
  conditions: conditionGroupSchema.optional(),
  /** Batch (section) this question belongs to; required once the form has sections. */
  sectionId: itemIdSchema.optional(),
};

const lengthBoundsOk = (f: { minLength?: number; maxLength: number }) =>
  f.minLength === undefined || f.minLength <= f.maxLength;
const lengthBoundsError = { message: 'minLength cannot exceed maxLength', path: ['minLength'] };

const isValidRegex = (source: string) => {
  try {
    new RegExp(source);
    return true;
  } catch {
    return false;
  }
};

export const PATTERN_PRESETS = ['email', 'phone', 'url', 'number'] as const;
export const patternSchema = z.discriminatedUnion('preset', [
  z.object({ preset: z.enum(PATTERN_PRESETS) }),
  z.object({
    preset: z.literal('custom'),
    regex: z.string().min(1).max(500).refine(isValidRegex, 'Invalid regular expression'),
  }),
]);
export type Pattern = z.infer<typeof patternSchema>;

export const shortAnswerFieldSchema = z
  .object({
    ...base,
    type: z.literal('short_answer'),
    placeholder: z.string().trim().max(120).optional(),
    /** Use the rich-text editor (bold, lists, links); answer is stored as HTML. */
    richText: z.boolean().optional(),
    /** Rich text only: patients can add images (uploaded, max 5 per answer). */
    allowImages: z.boolean().optional(),
    minLength: z.number().int().min(0).optional(),
    maxLength: z.number().int().min(1).max(255).default(255),
    pattern: patternSchema.optional(),
    patternMessage: z.string().trim().max(200).optional(),
  })
  .refine(lengthBoundsOk, lengthBoundsError);

export const paragraphFieldSchema = z
  .object({
    ...base,
    type: z.literal('paragraph'),
    placeholder: z.string().trim().max(120).optional(),
    /** Use the rich-text editor (bold, lists, links); answer is stored as HTML. */
    richText: z.boolean().optional(),
    /** Rich text only: patients can add images (uploaded, max 5 per answer). */
    allowImages: z.boolean().optional(),
    minLength: z.number().int().min(0).optional(),
    maxLength: z.number().int().min(1).max(5000).default(5000),
  })
  .refine(lengthBoundsOk, lengthBoundsError);

export const multipleChoiceFieldSchema = z.object({
  ...base,
  type: z.literal('multiple_choice'),
  options: optionsSchema,
  allowOther: z.boolean().optional(),
});

export const checkboxesFieldSchema = z
  .object({
    ...base,
    type: z.literal('checkboxes'),
    options: optionsSchema,
    minSelected: z.number().int().min(1).optional(),
    maxSelected: z.number().int().min(1).optional(),
  })
  .refine((f) => f.minSelected === undefined || f.maxSelected === undefined || f.minSelected <= f.maxSelected, {
    message: 'minSelected cannot exceed maxSelected',
    path: ['minSelected'],
  })
  .refine((f) => (f.maxSelected ?? 0) <= f.options.length && (f.minSelected ?? 0) <= f.options.length, {
    message: 'Selection limits cannot exceed the number of options',
    path: ['maxSelected'],
  });

export const dropdownFieldSchema = z.object({
  ...base,
  type: z.literal('dropdown'),
  options: optionsSchema,
});

export const ratingFieldSchema = z.object({
  ...base,
  type: z.literal('rating'),
  max: z.number().int().min(3, 'Rating max must be at least 3').max(10, 'Rating max must be at most 10').default(5),
  icon: z.enum(['star', 'number']).optional(),
});

const gridShape = {
  rows: gridItemsSchema(1, 'row'),
  columns: gridItemsSchema(2, 'column'),
  requireEachRow: z.boolean().optional(),
};
export const mcGridFieldSchema = z.object({ ...base, type: z.literal('mc_grid'), ...gridShape });
export const checkboxGridFieldSchema = z.object({ ...base, type: z.literal('checkbox_grid'), ...gridShape });

export const dateFieldSchema = z
  .object({
    ...base,
    type: z.literal('date'),
    minDate: dateStringSchema.optional(),
    maxDate: dateStringSchema.optional(),
    disallowPast: z.boolean().optional(),
    disallowFuture: z.boolean().optional(),
  })
  .refine((f) => !f.minDate || !f.maxDate || f.minDate <= f.maxDate, {
    message: 'minDate cannot be after maxDate',
    path: ['minDate'],
  });

export const timeFieldSchema = z
  .object({
    ...base,
    type: z.literal('time'),
    minTime: timeStringSchema.optional(),
    maxTime: timeStringSchema.optional(),
  })
  .refine((f) => !f.minTime || !f.maxTime || f.minTime <= f.maxTime, {
    message: 'minTime cannot be after maxTime',
    path: ['minTime'],
  });

/** What a file upload question may accept; the server checks the real type from the file's bytes. */
export const FILE_KINDS = ['image', 'pdf'] as const;
export type FileKind = (typeof FILE_KINDS)[number];
export const FILE_KIND_MIME: Record<FileKind, readonly string[]> = { image: IMAGE_MIME_TYPES, pdf: ['application/pdf'] };
/** Hard cap per file (MB); a question can set a lower one. */
export const MAX_FILE_MB = 10;

export const fileUploadFieldSchema = z.object({
  ...base,
  type: z.literal('file_upload'),
  accept: z.array(z.enum(FILE_KINDS)).min(1, 'Allow at least one file type').default(['image', 'pdf']),
  maxFiles: z.number().int().min(1, 'At least 1 file').max(10, 'At most 10 files').default(1),
  maxSizeMb: z.number().int().min(1).max(MAX_FILE_MB, `At most ${MAX_FILE_MB} MB`).default(MAX_FILE_MB),
});

export const fieldSchema = z.discriminatedUnion('type', [
  shortAnswerFieldSchema,
  paragraphFieldSchema,
  multipleChoiceFieldSchema,
  checkboxesFieldSchema,
  dropdownFieldSchema,
  ratingFieldSchema,
  mcGridFieldSchema,
  checkboxGridFieldSchema,
  dateFieldSchema,
  timeFieldSchema,
  fileUploadFieldSchema,
]);

/** Parsed (defaults applied) field. */
export type Field = z.infer<typeof fieldSchema>;
/** Field as the admin sends it (defaults optional). */
export type FieldInput = z.input<typeof fieldSchema>;
export type FieldOf<T extends FieldType> = Extract<Field, { type: T }>;
export type ChoiceField = FieldOf<'multiple_choice' | 'checkboxes' | 'dropdown'>;
export type GridField = FieldOf<'mc_grid' | 'checkbox_grid'>;
/** Omit that keeps each union member separate (plain Omit collapses the field union). */
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
