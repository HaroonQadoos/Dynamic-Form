import { FIELD_TYPES, type Field, type FieldType, type Section } from '@dynamic-form/shared';
import type { ReactNode } from 'react';
import { buttonClass, inputClass } from '../../components/ui/styles';
import { ConfigPanel } from './config/ConfigPanel';
import { Toggle } from './config/inputs';
import { describePath } from './errors';
import { changeType } from './field-factory';
import { FIELD_META } from './field-meta';
import { LogicPanel } from './LogicPanel';

interface Props {
  field: Field;
  index: number;
  earlier: Field[];
  autoKey: boolean;
  errors: { path: string; messages: string[] }[];
  sections: Section[];
  onChange: (f: Field) => void;
  onKeyChange: (key: string) => void;
  onSectionChange: (sectionId: string) => void;
  onSave: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="eyebrow">{label}</p>
      {children}
    </div>
  );
}

const boxClass = 'rounded-xl border border-slate-200/70 bg-surface p-3';

/** Right-hand panel: every setting of the selected question. */
export function FieldInspector({
  field,
  index,
  earlier,
  autoKey,
  errors,
  sections,
  onChange,
  onKeyChange,
  onSectionChange,
  onSave,
  onDuplicate,
  onDelete,
}: Props) {
  const step = sections.findIndex((s) => s.id === field.sectionId);
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="eyebrow">Selected field · Q{index + 1}</p>
          <h2 className="mt-1 truncate text-lg font-medium">{field.label || 'Untitled question'}</h2>
        </div>
        {step >= 0 && <span className="eyebrow shrink-0 rounded-full border border-slate-200 px-2 py-1">Step {step + 1}</span>}
      </div>

      {errors.length > 0 && (
        <ul className="space-y-0.5 rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">
          {errors.flatMap(({ path, messages }) =>
            messages.map((m) => (
              <li key={path + m}>
                {path && <strong className="font-medium">{describePath(path)}: </strong>}
                {m}
              </li>
            )),
          )}
        </ul>
      )}

      <Group label="Type">
        <select className={inputClass} aria-label="Question type" value={field.type} onChange={(e) => onChange(changeType(field, e.target.value as FieldType))}>
          {FIELD_TYPES.map((t) => (
            <option key={t} value={t}>
              {FIELD_META[t].label}
            </option>
          ))}
        </select>
      </Group>

      <Group label="Label">
        <input
          className={inputClass}
          aria-label="Question"
          placeholder="Question"
          value={field.label}
          onChange={(e) => onChange({ ...field, label: e.target.value })}
        />
      </Group>

      <Group label="Help text">
        <input
          className={inputClass}
          aria-label="Description"
          placeholder="Shown under the question (optional)"
          value={field.description ?? ''}
          onChange={(e) => onChange({ ...field, description: e.target.value || undefined })}
        />
      </Group>

      <Group label="Key">
        <input
          className={`${inputClass} font-mono text-xs`}
          aria-label="Key"
          spellCheck={false}
          value={field.key}
          onChange={(e) => onKeyChange(e.target.value)}
        />
        <p className="text-xs text-slate-500">{autoKey ? 'Follows the label until you edit it.' : 'snake_case, used in exports.'}</p>
      </Group>

      <div className={boxClass}>
        <Toggle label="Required" hint="People can't continue without it" checked={field.required} onChange={(required) => onChange({ ...field, required })} />
      </div>

      {sections.length > 1 && (
        <Group label="Batch">
          <select className={inputClass} aria-label="Batch" value={field.sectionId} onChange={(e) => onSectionChange(e.target.value)}>
            {sections.map((s, i) => (
              <option key={s.id} value={s.id}>
                {i + 1}. {s.title || 'Untitled'}
              </option>
            ))}
          </select>
        </Group>
      )}

      <Group label="Validation & options">
        <div className={boxClass}>
          <ConfigPanel field={field} onChange={onChange} />
        </div>
      </Group>

      <Group label={`Logic${field.conditions ? ` · ${field.conditions.rules.length} rule(s)` : ''}`}>
        <div className={boxClass}>
          <LogicPanel conditions={field.conditions} earlier={earlier} onChange={(conditions) => onChange({ ...field, conditions })} />
        </div>
      </Group>

      <div className="flex flex-wrap gap-2 border-t border-slate-200/70 pt-4">
        <button type="button" className={`${buttonClass.primary} w-full`} onClick={onSave}>
          ✓ Save question
        </button>
        <button type="button" className={`${buttonClass.secondary} flex-1`} onClick={onDuplicate}>
          ⧉ Duplicate
        </button>
        <button type="button" className={`${buttonClass.danger} flex-1`} onClick={onDelete}>
          🗑 Delete
        </button>
      </div>
    </div>
  );
}
