import type { GridField } from '@dynamic-form/shared';
import type { ReactNode } from 'react';

/** Row x column table, horizontally scrollable on small screens. `cell` renders the input. */
export function GridTable({ field, cell }: { field: GridField; cell: (rowId: string, columnId: string, label: string, first: boolean) => ReactNode }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-max border-separate border-spacing-y-1 text-sm">
        <thead>
          <tr>
            <td />
            {field.columns.map((c) => (
              <th key={c.id} scope="col" className="px-3 pb-1 text-center text-xs font-medium text-slate-600">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {field.rows.map((r, ri) => (
            <tr key={r.id} className="bg-slate-50">
              <th scope="row" className="rounded-l-md py-2 pr-4 pl-3 text-left font-normal">
                {r.label}
              </th>
              {field.columns.map((c, ci) => (
                <td key={c.id} className="px-3 py-2 text-center last:rounded-r-md">
                  {cell(r.id, c.id, `${r.label}: ${c.label}`, ri === 0 && ci === 0)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
