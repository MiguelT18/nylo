import { formatMoney, type Locale, type Reading } from '@nylo/shared';
import type { Translate } from '../i18n/index.ts';

export { timeAgo, timeUntil } from '@nylo/shared';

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
