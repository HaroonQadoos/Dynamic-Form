import { fieldSchema, type Field, type FieldInput } from '../src';

type Extra = Record<string, unknown>;
let order = 0;

/** Builds a parsed field with defaults applied. `order` auto-increments unless given. */
export const field = (type: Field['type'], key: string, extra: Extra = {}): Field =>
  fieldSchema.parse({ id: crypto.randomUUID(), key, label: key, type, order: order++, ...extra } as FieldInput);

export const opts = (...values: string[]) => values.map((v) => ({ id: `o_${v}`, label: v, value: v }));
export const items = (...ids: string[]) => ids.map((id) => ({ id, label: id }));
