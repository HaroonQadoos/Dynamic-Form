import type { Option } from '@dynamic-form/shared';
import { smallInputClass } from '../../../components/ui/styles';
import { newOption } from '../field-factory';
import { ListEditor } from './ListEditor';

/** Value follows the label until it is edited separately. */
export function OptionsEditor({ options, onChange }: { options: Option[]; onChange: (o: Option[]) => void }) {
  return (
    <ListEditor
      items={options}
      onChange={onChange}
      create={(n) => newOption(`Option ${n}`)}
      min={2}
      noun="option"
      renderItem={(o, update, i) => (
        <>
          <input
            className={`${smallInputClass} min-w-0 flex-1`}
            aria-label={`Option ${i + 1} label`}
            value={o.label}
            onChange={(e) => update({ ...o, label: e.target.value, value: o.value === o.label ? e.target.value : o.value })}
          />
          <input
            className={`${smallInputClass} w-20 min-w-0 font-mono text-xs text-slate-500`}
            aria-label={`Option ${i + 1} value`}
            title="Stored value"
            value={o.value}
            onChange={(e) => update({ ...o, value: e.target.value })}
          />
        </>
      )}
    />
  );
}
