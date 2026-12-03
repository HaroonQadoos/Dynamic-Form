import type { FieldOf } from '@dynamic-form/shared';
import { checkClass } from '../ui/styles';
import { asStringArray, toggle, type FieldProps } from './types';

export function CheckboxesField({ field, value, onChange, onBlur, inputRef, inputId, describedBy, invalid }: FieldProps<FieldOf<'checkboxes'>>) {
  const selected = asStringArray(value);
  return (
    <div className="space-y-2">
      {field.options.map((o, i) => (
        <label key={o.id} className="flex cursor-pointer items-center gap-3 text-sm">
          <input
            ref={i === 0 ? inputRef : undefined}
            id={i === 0 ? inputId : undefined}
            type="checkbox"
            className={checkClass}
            checked={selected.includes(o.value)}
            onChange={() => onChange(toggle(selected, o.value))}
            onBlur={onBlur}
            aria-invalid={invalid}
            aria-describedby={describedBy}
          />
          {o.label}
        </label>
      ))}
      {(field.minSelected || field.maxSelected) && (
        <p className="text-xs text-slate-500">
          {field.minSelected && `Select at least ${field.minSelected}. `}
          {field.maxSelected && `Select at most ${field.maxSelected}.`}
        </p>
      )}
    </div>
  );
}
