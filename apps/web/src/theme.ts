import { useState } from 'react';

export type Theme = 'dark' | 'light';
const KEY = 'df-theme';

const read = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

/** Dark is the default; the choice is remembered per browser. index.html applies it before first paint. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(read);
  const apply = (next: Theme) => {
    if (next === 'light') document.documentElement.dataset.theme = 'light';
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Storage blocked (private mode): the theme still applies for this visit.
    }
    setTheme(next);
  };
  return { theme, toggle: () => apply(theme === 'dark' ? 'light' : 'dark') };
}
