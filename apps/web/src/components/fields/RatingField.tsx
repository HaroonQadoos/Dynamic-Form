import type { FieldOf } from '@dynamic-form/shared';
import type { FieldProps } from './types';

/** Native radios (visually hidden) give arrow-key navigation for free. */
export function RatingField({ field, value, onChange, onBlur, inputRef, inputId, describedBy, invalid }: FieldProps<FieldOf<'rating'>>) {
  const current = typeof value === 'number' ? value : 0;
  const stars = field.icon !== 'number';
  return (
    <div className="flex flex-wrap gap-1">
      {Array.from({ length: field.max }, (_, i) => i + 1).map((n) => {
        const active = stars ? n <= current : n === current;
        return (
          <label key={n} className="cursor-pointer has-focus-visible:rounded-md has-focus-visible:outline-2 has-focus-visible:outline-brand-500">
            <input
              ref={n === 1 ? inputRef : undefined}
              id={n === 1 ? inputId : undefined}
              type="radio"
              name={field.key}
              value={n}
              className="sr-only"
              checked={n === current}
              onChange={() => onChange(n)}
              onBlur={onBlur}
              aria-invalid={invalid}
              aria-describedby={describedBy}
            />
            <span className="sr-only">{`${n} of ${field.max}`}</span>
            {stars ? (
              <span aria-hidden className={`block px-1 text-3xl leading-none transition ${active ? 'text-amber-400' : 'text-slate-300 hover:text-amber-200'}`}>
                ★
              </span>
            ) : (
              <span
                aria-hidden
                className={`flex size-10 items-center justify-center rounded-md border text-sm font-medium transition ${
                  active ? 'border-brand-600 bg-brand-600 text-on-brand' : 'border-slate-300 bg-surface hover:bg-brand-50'
                }`}
              >
                {n}
              </span>
            )}
          </label>
        );
      })}
    </div>
  );
}
