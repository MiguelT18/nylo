import { comparePrices, normalizePrice } from '../pricing/normalize-price.ts';
import type { AlertRule } from '../types/index.ts';
import { toStockState } from './stock-state.ts';

export interface AlertInput {
  rule: AlertRule;
  previousValue: string;
  nextValue: string;
}

export interface AlertEvaluation {
  /** El valor cambió: hay que guardar historial aunque no se avise. */
  changed: boolean;
  notify: boolean;
  /** La regla no se pudo evaluar; se registra y no se avisa. */
  error: 'INVALID_PRICE' | null;
}

export function evaluateAlert({ rule, previousValue, nextValue }: AlertInput): AlertEvaluation {
  const previous = previousValue.trim();
  const next = nextValue.trim();
  if (previous === next) return { changed: false, notify: false, error: null };

  switch (rule) {
    case 'ANY':
      return { changed: true, notify: true, error: null };
    case 'PRICE_DROP': {
      const previousPrice = normalizePrice(previous);
      const nextPrice = normalizePrice(next);
      if (previousPrice === null || nextPrice === null) {
        return { changed: true, notify: false, error: 'INVALID_PRICE' };
      }
      return { changed: true, notify: comparePrices(nextPrice, previousPrice) < 0, error: null };
    }
    case 'STOCK': {
      const state = toStockState(next);
      // Dos textos no reconocidos se comparan literalmente, y ya sabemos que difieren.
      const notify = state === 'UNKNOWN' || state !== toStockState(previous);
      return { changed: true, notify, error: null };
    }
  }
}
