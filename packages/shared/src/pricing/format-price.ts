import type { Locale } from '../types/index.ts';

// U+202F: espacio estrecho que no parte la línea.
const SEPARATORS: Record<Locale, { thousands: string; decimal: string }> = {
  es: { thousands: '\u202F', decimal: ',' },
  en: { thousands: ',', decimal: '.' },
};

/** Muestra un precio normalizado: `1 299,50` en español y `1,299.50` en inglés. */
export function formatPrice(price: string, locale: Locale): string {
  const { thousands, decimal } = SEPARATORS[locale];
  const [integer = '0', fraction] = price.split('.');
  const grouped = integer.replace(/\B(?=(?:\d{3})+$)/g, thousands);
  return fraction ? grouped + decimal + fraction : grouped;
}

/** `1 299,50 €` en español y `€1,299.50` en inglés; los códigos van detrás. */
export function formatMoney(amount: string, currency: string | null, language: Locale): string {
  const number = formatPrice(amount, language);
  if (!currency) return number;
  return language === 'en' && !/^[A-Z]{3}$/.test(currency) ? currency + number : `${number}\u00A0${currency}`;
}
