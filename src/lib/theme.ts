import { useCallback, useState } from 'react';

export type Theme = 'light' | 'dark';
export const THEME_KEY = 'cyv-theme';

/** The saved choice. Light unless "dark" was saved; the system setting is ignored.
 *  An old "system" (or any unknown value) is quietly replaced with light. */
export function readTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === 'dark') return 'dark';
    if (v !== null && v !== 'light') localStorage.removeItem(THEME_KEY);
    return 'light';
  } catch { return 'light'; }
}

/** Puts the choice on <html> and remembers it when storage allows. */
export function applyTheme(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme);
  try { localStorage.setItem(THEME_KEY, theme); }
  catch { /* storage blocked: the choice lasts until the page closes */ }
}

export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setState] = useState<Theme>(readTheme);
  const set = useCallback((t: Theme) => { applyTheme(t); setState(t); }, []);
  return [theme, set];
}
