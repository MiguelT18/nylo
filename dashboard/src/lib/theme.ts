import { useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';

const STORED = 'nylo-theme';
const SYSTEM_DARK = '(prefers-color-scheme: dark)';

/**
 * Lo que queda al alternar: el contrario de lo que se ve. Si coincide con el
 * sistema no se guarda nada (`null`), para volver a seguirlo.
 */
export const toggled = (shown: Theme, system: Theme): { shown: Theme; stored: Theme | null } => {
  const next = shown === 'dark' ? 'light' : 'dark';
  return { shown: next, stored: next === system ? null : next };
};

const systemTheme = (): Theme => (matchMedia(SYSTEM_DARK).matches ? 'dark' : 'light');

const readTheme = (): Theme | null => {
  const stored = localStorage.getItem(STORED);
  return stored === 'light' || stored === 'dark' ? stored : null;
};

/** El `<meta>` manda sobre `color-scheme` (ver `styles.css`); `index.html` lo pone antes de pintar. */
const showTheme = (theme: Theme | null) =>
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', theme ?? 'light dark');

/** El tema que se ve y cómo alternarlo. */
export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState(() => readTheme() ?? systemTheme());

  useEffect(() => {
    const media = matchMedia(SYSTEM_DARK);
    const follow = () => setTheme(readTheme() ?? systemTheme());
    media.addEventListener('change', follow);
    return () => media.removeEventListener('change', follow);
  }, []);

  const toggle = () => {
    const next = toggled(theme, systemTheme());
    if (next.stored) localStorage.setItem(STORED, next.stored);
    else localStorage.removeItem(STORED);
    showTheme(next.stored);
    setTheme(next.shown);
  };

  return [theme, toggle];
}
