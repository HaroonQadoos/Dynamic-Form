import type { GridItem } from '@dynamic-form/shared';
import { smallInputClass } from '../../../components/ui/styles';
import { newItem } from '../field-factory';
import { ListEditor } from './ListEditor';

export function ItemsEditor({ items, onChange, noun, min }: { items: GridItem[]; onChange: (i: GridItem[]) => void; noun: 'row' | 'column'; min: number }) {
  const title = noun === 'row' ? 'Row' : 'Column';
  return (
    <ListEditor
      items={items}
      onChange={onChange}
      create={(n) => newItem(`${title} ${n}`)}
      min={min}
      noun={noun}
      renderItem={(item, update, i) => (
        <input
          className={`${smallInputClass} min-w-0 flex-1`}
          aria-label={`${title} ${i + 1}`}
          value={item.label}
          onChange={(e) => update({ ...item, label: e.target.value })}
        />
      )}
    />
  );
}
