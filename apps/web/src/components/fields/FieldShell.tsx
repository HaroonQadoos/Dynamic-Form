import type { Field } from '@dynamic-form/shared';
import type { ReactNode } from 'react';
import { cardClass } from '../ui/styles';

const GROUP_TYPES = new Set<Field['type']>(['multiple_choice', 'checkboxes', 'rating', 'mc_grid', 'checkbox_grid', 'file_upload']);

export const fieldIds = (key: string) => ({ input: `q-${key}`, desc: `q-${key}-desc`, error: `q-${key}-error` });

/** Card with label/legend, description, required marker and error text for one question. */
export function FieldShell({ field, error, flat, children }: { field: Field; error?: string; flat?: boolean; children: ReactNode }) {
  const ids = fieldIds(field.key);
  const heading = (
    <>
      {field.label}
      {field.required && (
        <span className="ml-1 text-red-600" aria-hidden>
          *
        </span>
      )}
      {field.required && <span className="sr-only"> (required)</span>}
    </>
  );
  const body = (
    <>
      {field.description && (
        <p id={ids.desc} className="mb-3 -mt-1 text-sm text-slate-500">
          {field.description}
        </p>
      )}
      {children}
      {error && (
        <p id={ids.error} className="mt-2 flex items-center gap-1 text-sm text-red-600" role="alert">
          <span aria-hidden>⚠</span> {error}
        </p>
      )}
    </>
  );
  const ring = flat ? '' : `${cardClass} ${error ? 'border-red-300' : ''}`;
  if (GROUP_TYPES.has(field.type)) {
    return (
      <fieldset className={`q-field ${ring} min-w-0`}>
        <legend className="q-label float-left mb-3 w-full text-base font-medium">{heading}</legend>
        <div className="clear-both">{body}</div>
      </fieldset>
    );
  }
  return (
    <div className={`q-field ${ring}`}>
      <label htmlFor={ids.input} className="q-label mb-3 block text-base font-medium">
        {heading}
      </label>
      {body}
    </div>
  );
}
