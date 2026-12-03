import type { FieldOf } from '@dynamic-form/shared';
import { checkClass } from '../ui/styles';
import { GridTable } from './GridTable';
import { asRecord, type FieldProps } from './types';

export function McGridField({ field, value, onChange, onBlur, inputRef, inputId, describedBy, invalid }: FieldProps<FieldOf<'mc_grid'>>) {
  const answer = asRecord(value);
  return (
    <GridTable
      field={field}
      cell={(rowId, columnId, label, first) => (
        <input
          ref={first ? inputRef : undefined}
          id={first ? inputId : undefined}
          type="radio"
          name={`${field.key}-${rowId}`}
          className={checkClass}
          aria-label={label}
          checked={answer[rowId] === columnId}
          onChange={() => onChange({ ...answer, [rowId]: columnId })}
          onBlur={onBlur}
          aria-invalid={invalid}
          aria-describedby={describedBy}
        />
      )}
    />
  );
}
