import type { FieldOf } from '@dynamic-form/shared';
import { inputClass } from '../ui/styles';
import { asString, type FieldProps } from './types';

export function TimeField({ field, value, onChange, onBlur, inputRef, inputId, describedBy, invalid }: FieldProps<FieldOf<'time'>>) {
  return (
    <input
      id={inputId}
      ref={inputRef}
      type="time"
      className={`${inputClass} sm:max-w-[10rem]`}
      value={asString(value)}
      min={field.minTime}
      max={field.maxTime}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      aria-required={field.required}
    />
  );
}
