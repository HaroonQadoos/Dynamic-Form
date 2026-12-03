export function CharCounter({ length, max }: { length: number; max: number }) {
  const near = length > max * 0.9;
  return (
    <p className={`mt-1 text-right text-xs ${near ? 'text-amber-600' : 'text-slate-500'}`} aria-live="polite">
      {length}/{max}
    </p>
  );
}
