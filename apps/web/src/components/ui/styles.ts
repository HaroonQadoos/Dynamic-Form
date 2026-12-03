/** Shared Tailwind class strings (kept tiny on purpose: no component library). */
export const inputClass =
  'w-full rounded-lg border border-transparent bg-field px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 aria-[invalid=true]:border-red-500 disabled:opacity-60';

export const smallInputClass =
  'rounded-lg border border-transparent bg-field px-2 py-1 text-sm text-slate-900 outline-none hover:border-slate-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 aria-[invalid=true]:border-red-500';

const button = 'inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500';
export const buttonClass = {
  primary: `${button} bg-brand-600 text-on-brand shadow-[0_0_0_1px_rgba(255,255,255,0.08)_inset] hover:bg-brand-500`,
  secondary: `${button} border border-slate-200 bg-surface text-slate-800 hover:bg-slate-100`,
  ghost: `${button} text-slate-600 hover:bg-slate-100`,
  danger: `${button} text-red-600 hover:bg-red-50`,
  dangerSolid: `${button} bg-red-600 text-panel hover:bg-red-500`,
};

export const cardClass = 'rounded-2xl border border-slate-200/70 bg-surface p-5 sm:p-6';
/** Tall rounded column used by the builder's three panels. */
export const panelClass = 'rounded-2xl border border-slate-200/70 bg-panel';
export const checkClass = 'size-4 accent-brand-600';
