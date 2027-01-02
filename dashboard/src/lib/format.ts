import { formatMoney, type Locale, type Reading } from '@nylo/shared';
import type { Translate } from '../i18n/index.ts';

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

/** Cuánto se movió un precio, sin signo: `21 %`. `null` si no llega al 1 % o no hay con qué comparar. */
export function formatMove(before: string, after: string, language: Locale): string | null {
  const ratio = Math.abs(Number(after) - Number(before)) / Number(before);
  return Number.isFinite(ratio) && ratio >= 0.01 ? ratio.toLocaleString(language, { style: 'percent' }) : null;
}

/** `30 dic`; con el año cuando ya podría confundirse con el mismo día de este. */
export const formatDay = (at: number, now: number, language: Locale) =>
  new Date(at).toLocaleDateString(language, {
    day: 'numeric',
    month: 'short',
    year: now - at < 300 * 86_400_000 ? undefined : 'numeric',
  });

export const formatTime = (at: number, language: Locale) =>
  new Date(at).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' });

export function formatReading(t: Translate, language: Locale, reading: Reading): string {
  if (reading.kind === 'price') return formatMoney(reading.amount, reading.currency, language);
  return t(reading.kind === 'stock' ? `stock.${reading.state}` : 'reading.unknown');
}
