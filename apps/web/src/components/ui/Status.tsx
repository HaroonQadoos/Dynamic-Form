import type { ReactNode } from 'react';
import { ApiError } from '../../api/client';
import { cardClass } from './styles';

export function Loading() {
  return (
    <p className="p-8 text-center text-sm text-slate-500" role="status">
      Loading…
    </p>
  );
}

export function ErrorNotice({ error, children }: { error: unknown; children?: ReactNode }) {
  const message = error instanceof ApiError && error.status === 404 ? 'Not found.' : error instanceof Error ? error.message : 'Something went wrong.';
  return (
    <div className={`${cardClass} mx-auto mt-10 max-w-md text-center`} role="alert">
      <p className="text-slate-700">{children ?? message}</p>
    </div>
  );
}
