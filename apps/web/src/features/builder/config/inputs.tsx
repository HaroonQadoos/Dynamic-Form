import type { ReactNode } from 'react';
import { smallInputClass } from '../../../components/ui/styles';

export function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
      {label}
      {children}
    </label>
  );
}

export function NumberInput({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value?: number;
  onChange: (v?: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <Labeled label={label}>
      <input
        type="number"
        className={`${smallInputClass} w-24`}
        value={value ?? ''}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value === '' ? undefined : Math.trunc(Number(e.target.value)))}
      />
    </Labeled>
  );
}

export function TextInput({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
}: {
  label: string;
  value?: string;
  onChange: (v?: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <Labeled label={label}>
      <input
        type={type}
        className={`${smallInputClass} w-full min-w-0`}
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value || undefined)}
      />
    </Labeled>
  );
}

/** Pill switch (a real checkbox underneath, so it keeps keyboard and screen-reader behaviour). */
export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm text-slate-800">
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked ?? false} onChange={(e) => onChange(e.target.checked)} />
      <span className="flex min-w-0 flex-1 flex-col">
        {label}
        {hint && <span className="text-xs text-slate-500">{hint}</span>}
      </span>
      <span
        aria-hidden
        className="relative h-5 w-9 shrink-0 rounded-full bg-slate-300 transition peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4"
      />
    </label>
  );
}

export function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex min-h-6 min-w-6 items-center justify-center rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-30"
    >
      {children}
    </button>
  );
}
