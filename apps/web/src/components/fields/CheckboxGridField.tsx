import type { FieldOf } from '@dynamic-form/shared';
import { checkClass } from '../ui/styles';
import { GridTable } from './GridTable';
import { asRecord, asStringArray, toggle, type FieldProps } from './types';

export function CheckboxGridField({ field, value, onChange, onBlur, inputRef, inputId, describedBy, invalid }: FieldProps<FieldOf<'checkbox_grid'>>) {
  const answer = asRecord(value);
  return (
    <GridTable
      field={field}
      cell={(rowId, columnId, label, first) => {
        const row = asStringArray(answer[rowId]);
        return (
          <input
            ref={first ? inputRef : undefined}
            id={first ? inputId : undefined}
            type="checkbox"
            className={checkClass}
            aria-label={label}
            checked={row.includes(columnId)}
            onChange={() => onChange({ ...answer, [rowId]: toggle(row, columnId) })}
            onBlur={onBlur}
            aria-invalid={invalid}
            aria-describedby={describedBy}
          />
        );
      }}
    />
  );
}
