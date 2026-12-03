import type { FieldType } from './fields';
import type { Operator } from './conditions';

const PRESENCE: Operator[] = ['is_empty', 'is_not_empty'];
const EQUALITY: Operator[] = ['equals', 'not_equals'];
const SUBSTRING: Operator[] = ['contains', 'not_contains'];
const ORDERED: Operator[] = ['greater_than', 'less_than'];

/** Which operators a rule may use against a field of each type. */
export const OPERATORS_BY_TYPE: Record<FieldType, readonly Operator[]> = {
  short_answer: [...EQUALITY, ...SUBSTRING, ...PRESENCE],
  paragraph: [...EQUALITY, ...SUBSTRING, ...PRESENCE],
  multiple_choice: [...EQUALITY, ...PRESENCE],
  dropdown: [...EQUALITY, ...PRESENCE],
  checkboxes: [...SUBSTRING, ...PRESENCE],
  rating: [...EQUALITY, ...ORDERED, ...PRESENCE],
  date: [...EQUALITY, ...ORDERED, ...PRESENCE],
  time: [...EQUALITY, ...ORDERED, ...PRESENCE],
  mc_grid: PRESENCE,
  checkbox_grid: PRESENCE,
  file_upload: PRESENCE,
};
