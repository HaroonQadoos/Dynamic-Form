import type { FieldOf } from '@dynamic-form/shared';
import { inputClass } from '../ui/styles';
import { asString, type FieldProps } from './types';

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
const later = (a?: string, b?: string) => (a && b ? (a > b ? a : b) : a ?? b);
const earlier = (a?: string, b?: string) => (a && b ? (a < b ? a : b) : a ?? b);

export function DateField({ field, value, onChange, onBlur, inputRef, inputId, describedBy, invalid }: FieldProps<FieldOf<'date'>>) {
  const min = later(field.minDate, field.disallowPast ? today() : undefined);
  const max = earlier(field.maxDate, field.disallowFuture ? today() : undefined);
  return (
    <input
      id={inputId}
      ref={inputRef}
      type="date"
      className={`${inputClass} sm:max-w-xs`}
      value={asString(value)}
      min={min}
      max={max}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      aria-required={field.required}
    />
  );
}
