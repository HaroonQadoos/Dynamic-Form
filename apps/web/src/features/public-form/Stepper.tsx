interface Props {
  titles: string[];
  current: number;
  /** When given, steps are buttons (builder); otherwise plain text (public form). */
  onSelect?: (index: number) => void;
  /** 0–1: how much of the line after the current step is green (answered share of its questions). */
  fill?: number;
}

/** Numbered circles (✓ when done) with titles, joined by lines that fill green as steps are completed. */
export function Stepper({ titles, current, onSelect, fill = 0 }: Props) {
  return (
    <nav aria-label="Steps">
      <ol className="flex items-center gap-2 pb-7">
        {titles.map((title, i) => {
          const state = i === current ? 'current' : i < current ? 'done' : 'todo';
          const dot =
            state === 'done'
              ? 'border-brand-600 bg-brand-600 text-on-brand'
              : state === 'current'
                ? 'border-brand-600 bg-surface text-brand-600'
                : 'border-slate-300 bg-surface text-slate-500';
          const body = (
            <>
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${dot}`}>
                {state === 'done' ? '✓' : i + 1}
              </span>
              {/* Title hangs under the circle so the line runs straight from circle to circle. */}
              <span
                className={`absolute top-full mt-2 text-xs font-medium whitespace-nowrap ${i === 0 ? 'left-0' : i === titles.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2'} ${state === 'todo' ? 'text-slate-500' : 'text-brand-600'} ${state === 'current' ? '' : 'hidden sm:inline'}`}
              >
                {title || 'Untitled'}
              </span>
            </>
          );
          const last = i === titles.length - 1;
          return (
            <li key={i} className={`flex min-w-0 items-center gap-2 ${last ? '' : 'flex-1'}`} aria-current={state === 'current' ? 'step' : undefined}>
              {onSelect ? (
                <button type="button" className="relative flex shrink-0 rounded-full hover:opacity-80" onClick={() => onSelect(i)}>
                  {body}
                </button>
              ) : (
                <span className="relative flex shrink-0">{body}</span>
              )}
              {!last && (
                <span aria-hidden className="h-0.5 min-w-4 flex-1 overflow-hidden rounded-full bg-slate-200">
                  <span
                    className="block h-full bg-brand-600 transition-[width] duration-500 ease-out"
                    style={{ width: `${state === 'done' ? 100 : state === 'current' ? Math.round(fill * 100) : 0}%` }}
                  />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
