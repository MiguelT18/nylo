import type { StockState } from '../types/index.ts';

const IN_STOCK = new Set(['in stock', 'available', 'en stock', 'disponible', 'true', '1']);
const OUT_OF_STOCK = new Set([
  'out of stock',
  'sold out',
  'unavailable',
  'agotado',
  'no disponible',
  'sin stock',
  'false',
  '0',
]);

/** Reconoce textos completos; «Quedan 3 en stock» es `UNKNOWN`. */
export function toStockState(raw: string): StockState {
  const text = raw
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (IN_STOCK.has(text)) return 'IN_STOCK';
  if (OUT_OF_STOCK.has(text)) return 'OUT_OF_STOCK';
  return 'UNKNOWN';
}
