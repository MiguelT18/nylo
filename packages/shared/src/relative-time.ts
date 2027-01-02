import type { Locale } from './types/index.ts';

const UNITS = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
] as const;

function relative(ms: number, sign: 1 | -1, language: Locale): string {
  const elapsed = Math.max(0, ms);
  const [unit, size] = UNITS.find(([, unitMs]) => elapsed >= unitMs) ?? ['second', 60_000];
  // «5 d» no se entiende a la primera; «5 h» y «5 min», sí.
  const format = new Intl.RelativeTimeFormat(language, { numeric: 'auto', style: unit === 'day' ? 'long' : 'narrow' });
  return format.format(sign * Math.floor(elapsed / size), unit);
}

/** «hace 5 min». Un reloj atrasado no convierte lo ocurrido en futuro. */
export const timeAgo = (iso: string, now: number, language: Locale) => relative(now - Date.parse(iso), -1, language);

/** «dentro de 5 min»; si ya tocaba, «ahora». */
export const timeUntil = (iso: string, now: number, language: Locale) => relative(Date.parse(iso) - now, 1, language);
