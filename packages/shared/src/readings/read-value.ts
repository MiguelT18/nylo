import { toStockState } from '../alerts/stock-state.ts';
import { normalizePrice } from '../pricing/normalize-price.ts';
import type { AlertRule, StockState } from '../types/index.ts';

export type Reading =
  | { kind: 'price'; amount: string; /** Símbolo o código ISO; `null` si la tienda no lo escribe. */ currency: string | null }
  | { kind: 'stock'; state: Exclude<StockState, 'UNKNOWN'> }
  /** No se sabe qué dice la tienda (DEC-039). */
  | { kind: 'unknown' };

const CURRENCY_CODES = new Set(Intl.supportedValuesOf('currency'));
const UNKNOWN: Reading = { kind: 'unknown' };

/** Solo si el texto nombra una: «R$» es real brasileño, no dólar. */
export function findCurrency(raw: string): string | null {
  const symbols = raw.match(/R\$|[€£$¥₹]/g) ?? [];
  const codes = (raw.match(/(?<!\p{L})[A-Z]{3}(?!\p{L})/gu) ?? []).filter((code) => CURRENCY_CODES.has(code));
  const found = new Set(codes.length > 0 ? codes : symbols);
  const [currency] = found;
  return found.size === 1 && currency !== undefined ? currency : null;
}

function readPrice(raw: string): Reading {
  const amount = normalizePrice(raw);
  return amount === null ? UNKNOWN : { kind: 'price', amount, currency: findCurrency(raw) };
}

function readStock(raw: string): Reading {
  const state = toStockState(raw);
  return state === 'UNKNOWN' ? UNKNOWN : { kind: 'stock', state };
}

/** Qué dice un valor guardado, según lo que vigila su monitor. */
export function readValue(rule: AlertRule, raw: string): Reading {
  if (rule === 'PRICE_DROP') return readPrice(raw);
  if (rule === 'STOCK') return readStock(raw);

  // `ANY` puede vigilar un precio o un stock. Con letras, «Quedan 3» no es un
  // precio de 3: hace falta la moneda para darlo por bueno.
  if (!/\p{L}/u.test(raw)) return readPrice(raw);
  const stock = readStock(raw);
  if (stock.kind === 'stock') return stock;
  return findCurrency(raw) === null ? UNKNOWN : readPrice(raw);
}
