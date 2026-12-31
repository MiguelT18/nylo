import { describe, expect, it } from 'vitest';
import { type AlertRule, type Reading, findCurrency, readValue } from '../src/index.ts';

const price = (amount: string, currency: string | null): Reading => ({ kind: 'price', amount, currency });
const IN: Reading = { kind: 'stock', state: 'IN_STOCK' };
const OUT: Reading = { kind: 'stock', state: 'OUT_OF_STOCK' };
const UNKNOWN: Reading = { kind: 'unknown' };

describe('readValue', () => {
  it.each<[AlertRule, string, Reading]>([
    ['PRICE_DROP', '1.299,50 €', price('1299.50', '€')],
    ['PRICE_DROP', '6 850 SEK', price('6850', 'SEK')],
    ['PRICE_DROP', '19.99', price('19.99', null)],
    ['PRICE_DROP', 'Consultar', UNKNOWN],
    ['PRICE_DROP', '19,99 € 29,99 €', UNKNOWN],
    ['STOCK', 'Quantité en stock : 6', IN],
    ['STOCK', 'Agotado', OUT],
    ['STOCK', 'Disponible en 2 semanas', UNKNOWN],
    ['ANY', '19,99 €', price('19.99', '€')],
    ['ANY', 'PVP:\n2,45 €', price('2.45', '€')],
    ['ANY', '19.99', price('19.99', null)],
    ['ANY', '6 en stock', IN],
    ['ANY', 'Agotado', OUT],
    ['ANY', 'Quedan 3', UNKNOWN],
    ['ANY', 'Talla 42', UNKNOWN],
    ['ANY', 'Notificarme cuando esté disponible', UNKNOWN],
  ])('%s, %j', (rule, raw, reading) => {
    expect(readValue(rule, raw)).toEqual(reading);
  });
});

describe('findCurrency', () => {
  it.each([
    ['US$ 10', '$'],
    ['$10 USD', 'USD'],
    ['R$ 10', 'R$'],
    ['PVP: 10', null],
    ['10 € / £9', null],
    ['10', null],
  ])('%j → %j', (raw, currency) => {
    expect(findCurrency(raw)).toBe(currency);
  });
});
