import type { Field } from '@dynamic-form/shared';
import { useController, type Control, type FieldError } from 'react-hook-form';
import { CheckboxesField } from './CheckboxesField';
import { CheckboxGridField } from './CheckboxGridField';
import { DateField } from './DateField';
import { DropdownField } from './DropdownField';
import { FileUploadField } from './FileUploadField';
import { fieldIds, FieldShell } from './FieldShell';
import { McGridField } from './McGridField';
import { MultipleChoiceField } from './MultipleChoiceField';
import { ParagraphField } from './ParagraphField';
import { RatingField } from './RatingField';
import { ShortAnswerField } from './ShortAnswerField';
import { TimeField } from './TimeField';
import type { FieldProps } from './types';

type Base = Omit<FieldProps<Field>, 'field'>;

/** Maps `type` to its input component. Add a case here when adding a field type. */
const renderInput = (field: Field, p: Base) => {
  switch (field.type) {
    case 'short_answer':
      return <ShortAnswerField field={field} {...p} />;
    case 'paragraph':
      return <ParagraphField field={field} {...p} />;
    case 'multiple_choice':
      return <MultipleChoiceField field={field} {...p} />;
    case 'checkboxes':
      return <CheckboxesField field={field} {...p} />;
    case 'dropdown':
      return <DropdownField field={field} {...p} />;
    case 'rating':
      return <RatingField field={field} {...p} />;
    case 'mc_grid':
      return <McGridField field={field} {...p} />;
    case 'checkbox_grid':
      return <CheckboxGridField field={field} {...p} />;
    case 'date':
      return <DateField field={field} {...p} />;
    case 'time':
      return <TimeField field={field} {...p} />;
    case 'file_upload':
      return <FileUploadField field={field} {...p} />;
  }
};

/** Grid errors can be nested per row; surface the first message found. */
export const firstMessage = (error: FieldError | Record<string, unknown> | undefined): string | undefined => {
  if (!error) return undefined;
  if (typeof error.message === 'string' && error.message) return error.message;
  for (const child of Object.values(error)) {
    if (child && typeof child === 'object' && 'message' in child) {
      const msg = firstMessage(child as Record<string, unknown>);
      if (msg) return msg;
    }
  }
  return undefined;
};

/** `flat` drops the card around the question (used by the builder canvas). */
export function FieldRenderer({ field, control, flat }: { field: Field; control: Control<Record<string, unknown>>; flat?: boolean }) {
  const { field: ctl, fieldState } = useController({ name: field.key, control });
  const ids = fieldIds(field.key);
  const error = firstMessage(fieldState.error);
  const describedBy = [field.description && ids.desc, error && ids.error].filter(Boolean).join(' ') || undefined;
  return (
    <FieldShell field={field} error={error} flat={flat}>
      {renderInput(field, {
        value: ctl.value,
        onChange: ctl.onChange,
        onBlur: ctl.onBlur,
        inputRef: ctl.ref,
        inputId: ids.input,
        describedBy,
        invalid: Boolean(error),
      })}
    </FieldShell>
  );
}
