import { formatPrice, type Locale } from '@nylo/shared';

/** `1 299,50 €` en español y `€1,299.50` en inglés; los códigos van detrás. */
export function formatMoney(amount: string, currency: string | null, language: Locale): string {
  const number = formatPrice(amount, language);
  if (!currency) return number;
  return language === 'en' && !/^[A-Z]{3}$/.test(currency) ? currency + number : `${number}\u00A0${currency}`;
}

const UNITS = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
] as const;

/** «hace 5 min». Un reloj atrasado no convierte lo ocurrido en futuro. */
export function timeAgo(iso: string, now: number, language: Locale): string {
  const elapsed = Math.max(0, now - Date.parse(iso));
  const format = new Intl.RelativeTimeFormat(language, { numeric: 'auto', style: 'short' });
  const [unit, size] = UNITS.find(([, ms]) => elapsed >= ms) ?? ['second', 60_000];
  return format.format(-Math.floor(elapsed / size), unit);
}
