import type { Field } from '@dynamic-form/shared';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Human-readable cell text; grid ids are mapped to labels when the field is known. */
export const formatAnswer = (field: Field | undefined, value: unknown): string => {
  if (value === undefined || value === null) return '';
  if (Array.isArray(value)) return value.map((v) => (isRecord(v) && typeof v.name === 'string' ? v.name : String(v))).join('; ');
  if (isRecord(value)) {
    const grid = field && 'rows' in field ? field : undefined;
    const row = (id: string) => grid?.rows.find((r) => r.id === id)?.label ?? id;
    const col = (id: string) => grid?.columns.find((c) => c.id === id)?.label ?? id;
    return Object.entries(value)
      .map(([r, c]) => `${row(r)}: ${[c].flat().map((x) => col(String(x))).join(', ')}`)
      .join('; ');
  }
  const s = String(value);
  return s.startsWith('other:') ? `Other: ${s.slice(6)}` : s;
};
