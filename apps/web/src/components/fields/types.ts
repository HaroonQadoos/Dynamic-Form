import type { Field } from '@dynamic-form/shared';
import type { RefCallback } from 'react';

/** Props every field input receives from FieldRenderer. */
export interface FieldProps<F extends Field> {
  field: F;
  value: unknown;
  onChange: (value: unknown) => void;
  onBlur: () => void;
  /** Attach to the first focusable element so RHF can focus the field on error. */
  inputRef: RefCallback<HTMLElement>;
  inputId: string;
  describedBy?: string;
  invalid: boolean;
}

export const asString = (v: unknown) => (typeof v === 'string' ? v : '');
export const asStringArray = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
export const asRecord = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

export const toggle = (list: string[], item: string) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
