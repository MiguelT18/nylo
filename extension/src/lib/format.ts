import { formatMoney, type Locale, type Reading } from '@nylo/shared';
import type { Translate } from '../i18n/index.ts';

/** El dato en el idioma de la persona; vacío si no se entiende. */
export function describe(t: Translate, language: Locale, reading: Reading): string {
  if (reading.kind === 'price') return formatMoney(reading.amount, reading.currency, language);
  return reading.kind === 'stock' ? t(`stock.${reading.state}`) : '';
}
