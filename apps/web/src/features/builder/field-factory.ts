import type { Field, FieldType, Option } from '@dynamic-form/shared';

export const shortId = () => crypto.randomUUID().slice(0, 8);
export const newOption = (label: string): Option => ({ id: shortId(), label, value: label });
export const newItem = (label: string) => ({ id: shortId(), label });

type Base = Pick<Field, 'id' | 'key' | 'label' | 'required' | 'order' | 'description' | 'conditions' | 'sectionId'>;

const CHOICE = new Set<FieldType>(['multiple_choice', 'checkboxes', 'dropdown']);

/** A valid field of `type` with sensible defaults; `base` carries the common props. */
const build = (type: FieldType, base: Base, options?: Option[]): Field => {
  const opts = options ?? [newOption('Option 1'), newOption('Option 2')];
  switch (type) {
    case 'short_answer':
      return { ...base, type, maxLength: 255, richText: true, allowImages: true };
    case 'paragraph':
      return { ...base, type, maxLength: 5000, richText: true, allowImages: true };
    case 'multiple_choice':
      return { ...base, type, options: opts };
    case 'checkboxes':
      return { ...base, type, options: opts };
    case 'dropdown':
      return { ...base, type, options: opts };
    case 'rating':
      return { ...base, type, max: 5, icon: 'star' };
    case 'mc_grid':
    case 'checkbox_grid':
      return { ...base, type, rows: [newItem('Row 1')], columns: [newItem('Column 1'), newItem('Column 2')] };
    case 'date':
    case 'time':
      return { ...base, type };
    case 'file_upload':
      return { ...base, type, accept: ['image', 'pdf'], maxFiles: 1, maxSizeMb: 10 };
  }
};

export const newField = (type: FieldType, key: string, order: number, sectionId?: string): Field =>
  build(type, { id: crypto.randomUUID(), key, label: 'Untitled question', required: false, order, sectionId });

/** Switches type, keeping common props and options when moving between choice types. */
export const changeType = (field: Field, type: FieldType): Field => {
  const { id, key, label, required, order, description, conditions, sectionId } = field;
  const options = 'options' in field && CHOICE.has(type) ? field.options : undefined;
  return build(type, { id, key, label, required, order, description, conditions, sectionId }, options);
};
