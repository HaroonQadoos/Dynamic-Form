import type { Section } from '@dynamic-form/shared';
import { inputClass, smallInputClass } from '../../components/ui/styles';
import { IconButton } from './config/inputs';

interface Props {
  section: Section;
  index: number;
  total: number;
  onChange: (patch: Partial<Omit<Section, 'id'>>) => void;
  onMove: (by: -1 | 1) => void;
  onDelete: () => void;
  /** Every question in the form, for the "Edit questions" checklist. */
  /** Position of this batch's first question in the whole form, its size, and how many questions come after it. */
  first: number;
  count: number;
  after: number;
  onSizeChange: (size: number) => void;
}

/** Title card of one batch: the public form shows each batch as its own step. */
export function SectionHeader({ section, index, total, onChange, onMove, onDelete, first, count, after, onSizeChange }: Props) {
  const apply = (raw: string) => {
    const n = Number.parseInt(raw, 10);
    if (Number.isInteger(n) && n !== count) onSizeChange(n);
  };
  return (
    <div className="space-y-2 rounded-xl border border-dashed border-slate-200 p-3">
      <div className="flex items-center gap-2">
        <span className="eyebrow text-brand-700">
          Batch {index + 1} of {total}
        </span>
        <div className="ml-auto flex gap-1">
          <IconButton label="Move batch up" disabled={index === 0} onClick={() => onMove(-1)}>
            ↑
          </IconButton>
          <IconButton label="Move batch down" disabled={index === total - 1} onClick={() => onMove(1)}>
            ↓
          </IconButton>
          <IconButton label="Delete batch" onClick={onDelete}>
            🗑
          </IconButton>
        </div>
      </div>
      <input
        className={`${inputClass} font-medium`}
        aria-label="Batch title"
        placeholder="Batch title (e.g. Introduction)"
        value={section.title}
        onChange={(e) => onChange({ title: e.target.value })}
      />
      <input
        className={inputClass}
        aria-label="Batch description"
        placeholder="Description (optional)"
        value={section.description ?? ''}
        onChange={(e) => onChange({ description: e.target.value || undefined })}
      />
      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600">
        <label className="flex items-center gap-2">
          How many questions in this batch
          <input
            key={count}
            type="number"
            min={0}
            max={count + after}
            defaultValue={count}
            className={`${smallInputClass} w-20`}
            onBlur={(e) => apply(e.currentTarget.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), apply(e.currentTarget.value))}
          />
        </label>
        <span className="text-xs text-slate-500">
          {count ? `Questions ${first + 1}–${first + count}` : 'Empty'} · leftovers go to the next batch
        </span>
      </div>
    </div>
  );
}
