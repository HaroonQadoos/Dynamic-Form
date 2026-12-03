import { arrayMove } from '@dnd-kit/sortable';
import type { ReactNode } from 'react';
import { buttonClass } from '../../../components/ui/styles';
import { IconButton } from './inputs';

interface Props<T extends { id: string }> {
  items: T[];
  onChange: (items: T[]) => void;
  create: (n: number) => T;
  min: number;
  noun: string;
  renderItem: (item: T, update: (next: T) => void, index: number) => ReactNode;
}

/** Add / remove / reorder list used for options, grid rows and grid columns. */
export function ListEditor<T extends { id: string }>({ items, onChange, create, min, noun, renderItem }: Props<T>) {
  const move = (i: number, to: number) => onChange(arrayMove(items, i, to));
  return (
    <div className="space-y-1.5">
      {items.map((item, i) => (
        <div key={item.id} className="flex items-center gap-1.5">
          <div className="flex min-w-0 flex-1 gap-1.5">{renderItem(item, (next) => onChange(items.map((x) => (x.id === item.id ? next : x))), i)}</div>
          <IconButton label={`Move ${noun} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>
            ↑
          </IconButton>
          <IconButton label={`Move ${noun} down`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>
            ↓
          </IconButton>
          <IconButton label={`Remove ${noun}`} disabled={items.length <= min} onClick={() => onChange(items.filter((x) => x.id !== item.id))}>
            ✕
          </IconButton>
        </div>
      ))}
      <button type="button" className={`${buttonClass.ghost} px-2 py-1 text-brand-600`} onClick={() => onChange([...items, create(items.length + 1)])}>
        + Add {noun}
      </button>
    </div>
  );
}
