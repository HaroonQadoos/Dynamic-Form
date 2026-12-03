import { MAX_FILE_MB, type Field } from '@dynamic-form/shared';
import { smallInputClass } from '../../../components/ui/styles';
import { ItemsEditor } from './ItemsEditor';
import { Labeled, NumberInput, TextInput, Toggle } from './inputs';
import { OptionsEditor } from './OptionsEditor';
import { TextConfig } from './TextConfig';

/** Type-specific settings for one question. Add a case here when adding a field type. */
export function ConfigPanel({ field, onChange }: { field: Field; onChange: (f: Field) => void }) {
  switch (field.type) {
    case 'short_answer':
    case 'paragraph':
      return <TextConfig field={field} onChange={onChange} />;
    case 'dropdown':
      return <OptionsEditor options={field.options} onChange={(options) => onChange({ ...field, options })} />;
    case 'multiple_choice':
      return (
        <div className="space-y-3">
          <OptionsEditor options={field.options} onChange={(options) => onChange({ ...field, options })} />
          <Toggle label='Add "Other" with free text' checked={field.allowOther} onChange={(allowOther) => onChange({ ...field, allowOther })} />
        </div>
      );
    case 'checkboxes':
      return (
        <div className="space-y-3">
          <OptionsEditor options={field.options} onChange={(options) => onChange({ ...field, options })} />
          <div className="flex gap-4">
            <NumberInput label="Min selected" value={field.minSelected} min={1} onChange={(minSelected) => onChange({ ...field, minSelected })} />
            <NumberInput label="Max selected" value={field.maxSelected} min={1} onChange={(maxSelected) => onChange({ ...field, maxSelected })} />
          </div>
        </div>
      );
    case 'rating':
      return (
        <div className="flex gap-4">
          <Labeled label="Scale">
            <select className={smallInputClass} value={field.max} onChange={(e) => onChange({ ...field, max: Number(e.target.value) })}>
              {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <option key={n} value={n}>
                  1 to {n}
                </option>
              ))}
            </select>
          </Labeled>
          <Labeled label="Icon">
            <select
              className={smallInputClass}
              value={field.icon ?? 'star'}
              onChange={(e) => onChange({ ...field, icon: e.target.value === 'number' ? 'number' : 'star' })}
            >
              <option value="star">Stars</option>
              <option value="number">Numbers</option>
            </select>
          </Labeled>
        </div>
      );
    case 'mc_grid':
    case 'checkbox_grid':
      return (
        <div className="space-y-3">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-1 text-xs font-medium text-slate-600">Rows</p>
              <ItemsEditor noun="row" min={1} items={field.rows} onChange={(rows) => onChange({ ...field, rows })} />
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-slate-600">Columns</p>
              <ItemsEditor noun="column" min={2} items={field.columns} onChange={(columns) => onChange({ ...field, columns })} />
            </div>
          </div>
          <Toggle label="Require a response in each row" checked={field.requireEachRow} onChange={(requireEachRow) => onChange({ ...field, requireEachRow })} />
        </div>
      );
    case 'date':
      return (
        <div className="flex flex-wrap items-end gap-4">
          <TextInput type="date" label="Earliest" value={field.minDate} onChange={(minDate) => onChange({ ...field, minDate })} />
          <TextInput type="date" label="Latest" value={field.maxDate} onChange={(maxDate) => onChange({ ...field, maxDate })} />
          <Toggle label="No past dates" checked={field.disallowPast} onChange={(disallowPast) => onChange({ ...field, disallowPast })} />
          <Toggle label="No future dates" checked={field.disallowFuture} onChange={(disallowFuture) => onChange({ ...field, disallowFuture })} />
        </div>
      );
    case 'time':
      return (
        <div className="flex gap-4">
          <TextInput type="time" label="Earliest" value={field.minTime} onChange={(minTime) => onChange({ ...field, minTime })} />
          <TextInput type="time" label="Latest" value={field.maxTime} onChange={(maxTime) => onChange({ ...field, maxTime })} />
        </div>
      );
    case 'file_upload':
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <Toggle
              label="Images"
              hint="PNG, JPEG, WebP, GIF"
              checked={field.accept.includes('image')}
              onChange={(on) => onChange({ ...field, accept: on ? [...field.accept, 'image'] : field.accept.filter((k) => k !== 'image') })}
            />
            <Toggle
              label="PDF"
              checked={field.accept.includes('pdf')}
              onChange={(on) => onChange({ ...field, accept: on ? [...field.accept, 'pdf'] : field.accept.filter((k) => k !== 'pdf') })}
            />
          </div>
          <div className="flex flex-wrap gap-4">
            <NumberInput label="Max files (1–10)" value={field.maxFiles} min={1} max={10} onChange={(v) => onChange({ ...field, maxFiles: v ?? 1 })} />
            <NumberInput
              label={`Max size per file (MB, ≤ ${MAX_FILE_MB})`}
              value={field.maxSizeMb}
              min={1}
              max={MAX_FILE_MB}
              onChange={(v) => onChange({ ...field, maxSizeMb: v ?? MAX_FILE_MB })}
            />
          </div>
        </div>
      );
  }
}
