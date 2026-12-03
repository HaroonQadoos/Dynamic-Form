import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { buttonClass, inputClass } from './styles';

/** Themed replacement for window.confirm / window.prompt. Call from anywhere; <DialogHost /> renders it. */
interface Request {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button for destructive actions. */
  danger?: boolean;
  /** Present = prompt: asks for a value. */
  input?: { label: string; type?: 'text' | 'password'; minLength?: number; placeholder?: string; defaultValue?: string };
  resolve: (value: string | boolean | null) => void;
}

let current: Request | null = null;
const listeners = new Set<() => void>();
const set = (r: Request | null) => {
  current = r;
  listeners.forEach((l) => l());
};
const open = <T,>(r: Omit<Request, 'resolve'>) =>
  new Promise<T>((resolve) => {
    current?.resolve(current.input ? null : false); // a new dialog cancels the old one
    set({ ...r, resolve: resolve as Request['resolve'] });
  });

export const confirmDialog = (r: Omit<Request, 'resolve' | 'input'>) => open<boolean>(r);
export const promptDialog = (r: Omit<Request, 'resolve'> & { input: NonNullable<Request['input']> }) => open<string | null>(r);

export function DialogHost() {
  const req = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => current,
  );
  const ref = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState('');

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (req && !d.open) {
      setValue(req.input?.defaultValue ?? '');
      d.showModal();
    }
    if (!req && d.open) d.close();
  }, [req]);

  const finish = (ok: boolean) => {
    if (!req) return;
    req.resolve(req.input ? (ok ? value : null) : ok);
    set(null);
  };
  const tooShort = !!req?.input?.minLength && value.length < req.input.minLength;

  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => (e.preventDefault(), finish(false))}
      onClick={(e) => e.target === e.currentTarget && finish(false)}
      className="app-dialog m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-slate-200/70 bg-panel p-0 text-slate-900 shadow-2xl"
    >
      {req && (
        <form
          method="dialog"
          className="space-y-4 p-5 sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (!tooShort) finish(true);
          }}
        >
          <div className="flex items-start gap-3">
            <span
              aria-hidden
              className={`flex size-9 shrink-0 items-center justify-center rounded-xl text-base ${req.danger ? 'bg-red-50 text-red-600' : 'bg-brand-50 text-brand-700'}`}
            >
              {req.danger ? '!' : req.input ? '✎' : '?'}
            </span>
            <div className="min-w-0 space-y-1 pt-1">
              <h2 id="dialog-title" className="font-semibold">
                {req.title}
              </h2>
              {req.message && <p className="text-sm whitespace-pre-line text-slate-600">{req.message}</p>}
            </div>
          </div>
          {req.input && (
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{req.input.label}</span>
              <input
                autoFocus
                className={inputClass}
                type={req.input.type ?? 'text'}
                autoComplete={req.input.type === 'password' ? 'new-password' : 'off'}
                placeholder={req.input.placeholder}
                onFocus={(e) => e.target.select()}
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
              {tooShort && value && <span className="text-xs text-slate-500">At least {req.input.minLength} characters.</span>}
            </label>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className={buttonClass.secondary} onClick={() => finish(false)} autoFocus={!req.input}>
              {req.cancelLabel ?? 'Cancel'}
            </button>
            <button type="submit" disabled={tooShort || (!!req.input && !value)} className={req.danger ? buttonClass.dangerSolid : buttonClass.primary}>
              {req.confirmLabel ?? 'OK'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
