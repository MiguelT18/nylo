import { type AlertRule, readValue } from '@nylo/shared';
import type { HistoryEntry } from './monitors.ts';

export interface PricePoint {
  /** Milisegundos. */
  at: number;
  /** Precio normalizado; `null` corta la línea: no se sabe cuánto valía. */
  amount: string | null;
}

export interface PriceSeries {
  currency: string | null;
  points: PricePoint[];
}

/**
 * Los precios del historial, del más antiguo al más reciente. `null` si no hay
 * ninguno. Dos monedas no caben en una misma escala: manda la más reciente.
 */
export function priceSeries(rule: AlertRule, history: HistoryEntry[]): PriceSeries | null {
  const readings = history
    .map(({ value, recordedAt }) => ({ at: Date.parse(recordedAt), reading: readValue(rule, value) }))
    .toSorted((a, b) => a.at - b.at);
  const latest = readings.map(({ reading }) => reading).findLast((reading) => reading.kind === 'price');
  if (!latest) return null;
  return {
    currency: latest.currency,
    points: readings.map(({ at, reading }) => ({
      at,
      amount: reading.kind === 'price' && reading.currency === latest.currency ? reading.amount : null,
    })),
  };
}
