import { useSyncExternalStore } from 'react';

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

const readChoice = (): Theme | null => {
  const stored = localStorage.getItem(STORED);
  return stored === 'light' || stored === 'dark' ? stored : null;
};

const listeners = new Set<() => void>();

/** `null` es seguir al sistema. El `<meta>` manda sobre `color-scheme` (ver `styles.css`). */
function choose(choice: Theme | null) {
  if (choice) localStorage.setItem(STORED, choice);
  else localStorage.removeItem(STORED);
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', choice ?? 'light dark');
  for (const notify of listeners) notify();
}

function subscribe(onChange: () => void) {
  const media = matchMedia(SYSTEM_DARK);
  listeners.add(onChange);
  media.addEventListener('change', onChange);
  return () => {
    listeners.delete(onChange);
    media.removeEventListener('change', onChange);
  };
}

/** El tema elegido, el que se ve y cómo cambiarlo; lo comparten el botón y la página de la cuenta. */
export function useTheme() {
  const choice = useSyncExternalStore(subscribe, readChoice);
  const shown = useSyncExternalStore(subscribe, () => readChoice() ?? systemTheme());
  return { choice, shown, choose, toggle: () => choose(toggled(shown, systemTheme()).stored) };
}
