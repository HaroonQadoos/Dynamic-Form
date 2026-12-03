import type { FieldOf } from '@dynamic-form/shared';
import { checkClass, smallInputClass } from '../ui/styles';
import { asString, type FieldProps } from './types';

const OTHER = 'other:';

export function MultipleChoiceField({ field, value, onChange, onBlur, inputRef, inputId, describedBy, invalid }: FieldProps<FieldOf<'multiple_choice'>>) {
  const current = asString(value);
  const isOther = current.startsWith(OTHER);
  const aria = { 'aria-invalid': invalid, 'aria-describedby': describedBy, onBlur };
  return (
    <div className="space-y-2">
      {field.options.map((o, i) => (
        <label key={o.id} className="flex cursor-pointer items-center gap-3 text-sm">
          <input
            ref={i === 0 ? inputRef : undefined}
            id={i === 0 ? inputId : undefined}
            type="radio"
            name={field.key}
            className={checkClass}
            checked={current === o.value}
            onChange={() => onChange(o.value)}
            {...aria}
          />
          {o.label}
        </label>
      ))}
      {field.allowOther && (
        <div className="flex items-center gap-3 text-sm">
          <input
            id={`${inputId}-other`}
            type="radio"
            name={field.key}
            className={checkClass}
            checked={isOther}
            onChange={() => onChange(OTHER)}
            {...aria}
          />
          <label htmlFor={`${inputId}-other`}>Other:</label>
          <input
            className={`${smallInputClass} flex-1`}
            aria-label="Other answer"
            value={isOther ? current.slice(OTHER.length) : ''}
            onFocus={() => !isOther && onChange(OTHER)}
            onChange={(e) => onChange(OTHER + e.target.value)}
            {...aria}
          />
        </div>
      )}
    </div>
  );
}
