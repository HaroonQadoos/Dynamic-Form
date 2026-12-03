import { useTheme } from '../../theme';

/** Round icon button: ☀ in dark mode (switch to light), ☾ in light mode. */
export function ThemeSwitch() {
  const { theme, toggle } = useTheme();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={theme === 'light'}
      aria-label="Light theme"
      title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={toggle}
      className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/70 bg-surface text-base text-slate-700 transition hover:text-slate-900"
    >
      {theme === 'dark' ? '☀' : '☾'}
    </button>
  );
}
