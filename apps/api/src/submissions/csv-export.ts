import { richTextToPlain, type Answers, type Field } from '@dynamic-form/shared';

interface Row {
  formVersion: number;
  patient?: string;
  answers: Answers;
  createdAt: Date;
}

interface Column {
  id: string;
  header: string;
  value: (answers: Answers) => string;
}

const asString = (v: unknown): string => {
  if (v === undefined || v === null) return '';
  if (Array.isArray(v)) return v.map(asString).join('; ');
  return typeof v === 'string' ? richTextToPlain(v) : String(v);
};

const choiceLabel = (v: unknown) => {
  const s = asString(v);
  return s.startsWith('other:') ? `Other: ${s.slice(6)}` : s;
};

/** One column per question, one per row for grids ("Question [Row]"); grid cells show column labels. */
const columnsFor = (field: Field): Column[] => {
  if (field.type === 'file_upload') {
    return [{ id: field.key, header: field.label, value: (a) => ((a[field.key] as { name: string }[] | undefined) ?? []).map((f) => f.name).join('; ') }];
  }
  if (field.type !== 'mc_grid' && field.type !== 'checkbox_grid') {
    return [{ id: field.key, header: field.label, value: (a) => choiceLabel(a[field.key]) }];
  }
  const label = new Map(field.columns.map((c) => [c.id, c.label]));
  return field.rows.map((row) => ({
    id: `${field.key}.${row.id}`,
    header: `${field.label} [${row.label}]`,
    value: (a) => {
      const cell = (a[field.key] as Record<string, string | string[]> | undefined)?.[row.id];
      return [cell ?? []]
        .flat()
        .map((id) => label.get(id) ?? id)
        .join('; ');
    },
  }));
};

/** Columns from the newest version first; older versions only add columns that no longer exist. */
const buildColumns = (versionsNewestFirst: { fields: Field[] }[]): Column[] => {
  const seen = new Set<string>();
  return versionsNewestFirst
    .flatMap((v) => [...v.fields].sort((a, b) => a.order - b.order).flatMap(columnsFor))
    .filter((c) => !seen.has(c.id) && seen.add(c.id));
};

const escapeCell = (value: string) => {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value; // block spreadsheet formula injection
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const buildCsv = (versionsNewestFirst: { fields: Field[] }[], rows: Row[]): string => {
  const columns = buildColumns(versionsNewestFirst);
  const header = ['Submitted at', 'Version', 'Patient', ...columns.map((c) => c.header)];
  const lines = rows.map((r) => [r.createdAt.toISOString(), String(r.formVersion), r.patient ?? '', ...columns.map((c) => c.value(r.answers))]);
  return [header, ...lines].map((cells) => cells.map(escapeCell).join(',')).join('\r\n') + '\r\n';
};
