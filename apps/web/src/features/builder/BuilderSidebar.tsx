import { FIELD_TYPES, type Field, type FieldType, type Section } from '@dynamic-form/shared';
import { FIELD_META } from './field-meta';

interface Props {
  fields: Field[];
  sections: Section[];
  currentSection?: string;
  onAddField: (type: FieldType) => void;
  onSelectSection: (id: string) => void;
  onAddSection: () => void;
  onSelectField: (id: string) => void;
}

const tileClass =
  'flex items-center gap-2 rounded-xl border border-slate-200/70 bg-surface px-2.5 py-2 text-left text-xs text-slate-800 transition hover:border-brand-500/60 hover:bg-brand-50';

/** Left panel: add questions, jump between batches, and see which questions have logic. */
export function BuilderSidebar({ fields, sections, currentSection, onAddField, onSelectSection, onAddSection, onSelectField }: Props) {
  const withLogic = fields.filter((f) => f.conditions?.rules.length);
  const label = (key: string) => fields.find((f) => f.key === key)?.label ?? key;
  const target = sections.find((s) => s.id === currentSection);
  return (
    <div className="flex h-full flex-col gap-6">
      <section className="space-y-2">
        <p className="eyebrow">Add a field{target ? ` · to ${target.title || 'this batch'}` : ''}</p>
        <div className="grid grid-cols-2 gap-2">
          {FIELD_TYPES.map((t) => (
            <button key={t} type="button" className={tileClass} title={FIELD_META[t].label} onClick={() => onAddField(t)}>
              <span aria-hidden className="w-4 text-center text-slate-500">
                {FIELD_META[t].icon}
              </span>
              <span className="truncate">{FIELD_META[t].short}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <p className="eyebrow">Batches · {sections.length || 'none'}</p>
        {sections.length === 0 && <p className="text-xs text-slate-500">One page with every question. Add a batch to split the form into steps.</p>}
        <ul className="space-y-1">
          {sections.map((s, i) => {
            const count = fields.filter((f) => f.sectionId === s.id).length;
            const active = s.id === currentSection;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  aria-current={active || undefined}
                  className={`flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left text-sm transition ${active ? 'bg-brand-50 text-slate-900' : 'text-slate-600 hover:bg-slate-50'}`}
                  onClick={() => onSelectSection(s.id)}
                >
                  <span className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${active ? 'bg-brand-600 text-on-brand' : 'bg-slate-200 text-slate-500'}`}>
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{s.title || 'Untitled'}</span>
                  <span className="font-mono text-[10px] text-slate-500">{count}Q</span>
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" className={`${tileClass} w-full justify-center`} onClick={onAddSection}>
          + Add batch
        </button>
      </section>

      <section className="mt-auto rounded-xl border border-slate-200/70 bg-surface p-3">
        <p className="eyebrow text-brand-700">
          Logic · {withLogic.length} {withLogic.length === 1 ? 'rule' : 'rules'}
        </p>
        {withLogic.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">No conditional questions yet. Select a question and add logic on the right.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {withLogic.map((f) => (
              <li key={f.id}>
                <button type="button" className="text-left text-xs text-slate-700 hover:text-slate-900" onClick={() => onSelectField(f.id)}>
                  Show <span className="text-slate-900">“{f.label}”</span> when {f.conditions!.rules.map((r) => `“${label(r.fieldKey)}”`).join(f.conditions!.logic === 'AND' ? ' and ' : ' or ')} match
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
