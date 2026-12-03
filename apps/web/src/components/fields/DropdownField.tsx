import type { FieldOf } from '@dynamic-form/shared';
import { inputClass } from '../ui/styles';
import { asString, type FieldProps } from './types';

export function DropdownField({ field, value, onChange, onBlur, inputRef, inputId, describedBy, invalid }: FieldProps<FieldOf<'dropdown'>>) {
  return (
    <select
      id={inputId}
      ref={inputRef}
      className={`${inputClass} sm:max-w-xs`}
      value={asString(value)}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      aria-required={field.required}
    >
      <option value="">Choose…</option>
      {field.options.map((o) => (
        <option key={o.id} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
