import { PATTERN_PRESETS, type FieldOf, type Pattern } from '@dynamic-form/shared';
import { smallInputClass } from '../../../components/ui/styles';
import { Labeled, NumberInput, TextInput, Toggle } from './inputs';

type TextField = FieldOf<'short_answer' | 'paragraph'>;
const LIMIT = { short_answer: 255, paragraph: 5000 } as const;

export function TextConfig<F extends TextField>({ field, onChange }: { field: F; onChange: (f: F) => void }) {
  const limit = LIMIT[field.type];
  return (
    <div className="flex flex-wrap items-end gap-4">
      <TextInput
        label="Placeholder"
        placeholder="Shown when empty (optional)"
        value={field.placeholder}
        onChange={(placeholder) => onChange({ ...field, placeholder })}
      />
      <NumberInput label="Min length" value={field.minLength} min={0} max={limit} onChange={(minLength) => onChange({ ...field, minLength })} />
      <NumberInput
        label={`Max length (≤ ${limit})`}
        value={field.maxLength}
        min={1}
        max={limit}
        onChange={(v) => onChange({ ...field, maxLength: v ?? limit })}
      />
      {field.type === 'short_answer' && <PatternConfig field={field} onChange={(f) => onChange(f as F)} />}
      {!(field.type === 'short_answer' && field.pattern) && (
        <Toggle
          label="Rich text editor"
          hint="Patients can use bold, italic, links (and lists in paragraphs)."
          checked={field.richText}
          onChange={(v) => onChange({ ...field, richText: v || undefined, allowImages: v || undefined })}
        />
      )}
      {field.richText && !(field.type === 'short_answer' && field.pattern) && (
        <Toggle
          label="Allow images"
          hint="Patients can upload up to 5 images (PNG, JPEG, WebP, GIF, 5 MB each). Only signed-in staff can view them."
          checked={field.allowImages}
          onChange={(v) => onChange({ ...field, allowImages: v || undefined })}
        />
      )}
    </div>
  );
}

function PatternConfig({ field, onChange }: { field: FieldOf<'short_answer'>; onChange: (f: FieldOf<'short_answer'>) => void }) {
  const preset = field.pattern?.preset ?? '';
  const setPattern = (pattern?: Pattern) => onChange({ ...field, pattern });
  return (
    <>
      <Labeled label="Format">
        <select
          className={smallInputClass}
          value={preset}
          onChange={(e) => {
            const v = e.target.value;
            setPattern(v === '' ? undefined : v === 'custom' ? { preset: 'custom', regex: '.*' } : { preset: v as (typeof PATTERN_PRESETS)[number] });
          }}
        >
          <option value="">Any text</option>
          {PATTERN_PRESETS.map((p) => (
            <option key={p} value={p}>
              {p[0]?.toUpperCase() + p.slice(1)}
            </option>
          ))}
          <option value="custom">Custom regex</option>
        </select>
      </Labeled>
      {field.pattern?.preset === 'custom' && (
        <TextInput label="Regex" value={field.pattern.regex} onChange={(regex) => setPattern({ preset: 'custom', regex: regex ?? '' })} />
      )}
      {field.pattern && (
        <TextInput
          label="Error message"
          placeholder="Default message"
          value={field.patternMessage}
          onChange={(patternMessage) => onChange({ ...field, patternMessage })}
        />
      )}
    </>
  );
}
