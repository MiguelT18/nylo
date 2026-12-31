import { comparePrices, normalizePrice } from '../pricing/normalize-price.ts';
import type { AlertRule } from '../types/index.ts';
import { toStockState } from './stock-state.ts';

export interface AlertInput {
  rule: AlertRule;
  previousValue: string;
  nextValue: string;
}

export interface AlertEvaluation {
  /**
   * Hay un valor nuevo y fiable: se guarda en `last_value` y en el historial,
   * se avise o no. En `false` con `error`, se conserva el último valor bueno.
   */
  changed: boolean;
  notify: boolean;
  /** No se sabe qué dice la tienda; se registra y no se avisa. */
  error: 'INVALID_PRICE' | 'UNKNOWN_STOCK' | null;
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
      if (nextPrice === null) return { changed: false, notify: false, error: 'INVALID_PRICE' };
      if (previousPrice === null) return { changed: true, notify: false, error: 'INVALID_PRICE' };
      return { changed: true, notify: comparePrices(nextPrice, previousPrice) < 0, error: null };
    }
    case 'STOCK': {
      const state = toStockState(next);
      const previousState = toStockState(previous);
      if (state === 'UNKNOWN') return { changed: false, notify: false, error: 'UNKNOWN_STOCK' };
      if (previousState === 'UNKNOWN') return { changed: true, notify: false, error: 'UNKNOWN_STOCK' };
      return { changed: true, notify: state !== previousState, error: null };
    }
  }
}
