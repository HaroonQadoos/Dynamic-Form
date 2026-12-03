import type { FormStatus } from '@dynamic-form/shared';

const STYLE: Record<FormStatus, string> = {
  draft: 'bg-slate-100 text-slate-700',
  published: 'bg-emerald-100 text-emerald-800',
  closed: 'bg-amber-100 text-amber-800',
};

export function StatusBadge({ status }: { status: FormStatus }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STYLE[status]}`}>{status}</span>;
}
