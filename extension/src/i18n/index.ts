import type { Locale } from '@nylo/shared';
import { storage } from '../lib/storage.ts';
import en from './en.json';
import es from './es.json';

export type Key = keyof typeof es;
export type Translate = (key: Key, vars?: Record<string, string | number>) => string;

const dictionaries: Record<Locale, Record<Key, string>> = { es, en };
const LANGUAGE = 'nylo-language';

export const translator =
  (language: Locale): Translate =>
  (key, vars = {}) =>
    dictionaries[language][key].replace(/\{(\w+)\}/g, (match, name: string) => String(vars[name] ?? match));

export const readLanguage = async (): Promise<Locale> => ((await storage.getItem(LANGUAGE)) === 'en' ? 'en' : 'es');

export const saveLanguage = (language: Locale) => storage.setItem(LANGUAGE, language);
