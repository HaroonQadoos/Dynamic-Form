import { z } from 'zod';

export const KEY_REGEX = /^[a-z][a-z0-9_]*$/;
export const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const fieldKeySchema = z
  .string()
  .max(64, 'Key must be at most 64 characters')
  .regex(KEY_REGEX, 'Key must be snake_case (a-z, 0-9, _) and start with a letter');

export const dateStringSchema = z
  .string()
  .regex(DATE_REGEX, 'Date must be YYYY-MM-DD')
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), 'Invalid date');

export const timeStringSchema = z.string().regex(TIME_REGEX, 'Time must be HH:mm (24h)');

/** Option / row / column ids become object keys in stored answers, so keep them Mongo-safe. */
export const itemIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'Id may only contain letters, digits, _ and -');

export const optionSchema = z.object({
  id: itemIdSchema,
  label: z.string().trim().min(1, 'Option label is required').max(200),
  value: z.string().trim().min(1, 'Option value is required').max(200),
});
export type Option = z.infer<typeof optionSchema>;

const hasUnique = <T>(items: T[], pick: (item: T) => string) =>
  new Set(items.map(pick)).size === items.length;

export const optionsSchema = z
  .array(optionSchema)
  .min(2, 'At least 2 options are required')
  .max(100)
  .refine((o) => hasUnique(o, (x) => x.id), 'Option ids must be unique')
  .refine((o) => hasUnique(o, (x) => x.value), 'Option values must be unique');

export const gridItemSchema = z.object({
  id: itemIdSchema,
  label: z.string().trim().min(1, 'Label is required').max(200),
});
export type GridItem = z.infer<typeof gridItemSchema>;

export const gridItemsSchema = (min: number, noun: string) =>
  z
    .array(gridItemSchema)
    .min(min, `At least ${min} ${noun}${min > 1 ? 's are' : ' is'} required`)
    .max(50)
    .refine((items) => hasUnique(items, (x) => x.id), `${noun} ids must be unique`);
