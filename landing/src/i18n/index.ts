import en from './en.json';
import es from './es.json';

export type Lang = 'es' | 'en';
export type Key = keyof typeof es;

const dictionaries: Record<Lang, Record<Key, string>> = { es, en };

export const translator = (lang: Lang) => (key: Key) => dictionaries[lang][key];

export const routes = {
  es: { home: '/', privacy: '/privacidad', thanks: '/gracias' },
  en: { home: '/en/', privacy: '/en/privacy', thanks: '/en/thanks' },
} as const;
