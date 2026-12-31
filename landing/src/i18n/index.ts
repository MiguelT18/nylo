import en from './en.json';
import es from './es.json';

export type Lang = 'es' | 'en';
export type Key = keyof typeof es;

const dictionaries: Record<Lang, Record<Key, string>> = { es, en };

export const useTranslations = (lang: Lang) => (key: Key) => dictionaries[lang][key];

export const routes = {
  es: { home: '/', privacy: '/privacidad' },
  en: { home: '/en/', privacy: '/en/privacy' },
} as const;
