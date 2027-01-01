import { type AlertRule, type Locale, readValue } from '@nylo/shared';
import type { Translate } from '../i18n/index.ts';
import type { HistoryEntry, Monitor } from './monitors.ts';

// Excel en español espera punto y coma, y coma en los decimales.
const SEPARATOR: Record<Locale, string> = { es: ';', en: ',' };

/**
 * El texto lo escribe la tienda: con «=», «+», «-» o «@» delante, la hoja de
 * cálculo lo ejecutaría como fórmula.
 */
function cell(text: string): string {
  const safe = /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

function meaning(t: Translate, language: Locale, rule: AlertRule, value: string): [string, string] {
  const reading = readValue(rule, value);
  if (reading.kind === 'price') {
    return [language === 'es' ? reading.amount.replace('.', ',') : reading.amount, reading.currency ?? ''];
  }
  return [t(reading.kind === 'stock' ? `stock.${reading.state}` : 'reading.unknown'), ''];
}

/** El historial, del más reciente al más antiguo, con las fechas en UTC. */
export function historyCsv(t: Translate, language: Locale, monitor: Monitor, history: HistoryEntry[]): string {
  const rows = [
    [t('csv.product'), t('csv.url'), t('csv.date'), t('csv.value'), t('csv.currency'), t('csv.original')],
    // El valor que ya regía no lleva su fecha real: no es una fila del historial.
    ...history.filter(({ carried }) => !carried).map(({ value, recordedAt }) => [
      monitor.title,
      monitor.url,
      new Date(recordedAt).toISOString(),
      ...meaning(t, language, monitor.alertRule, value),
      value,
    ]),
  ];
  // La marca inicial hace que Excel lea bien las tildes.
  return `\uFEFF${rows.map((row) => row.map(cell).join(SEPARATOR[language])).join('\r\n')}\r\n`;
}

/** `nylo-teclado-k2-2026-12-31.csv` */
export function csvName(title: string, today: Date): string {
  const slug = title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z\d]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '');
  return `nylo-${slug || 'historial'}-${today.toISOString().slice(0, 10)}.csv`;
}
