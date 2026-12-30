import { describe, expect, it } from 'vitest';
import { type AlertRule, evaluateAlert, toStockState } from '../src/index.ts';

describe('evaluateAlert', () => {
  it.each<[string, AlertRule, string, string, boolean]>([
    ['T-ALERT-01', 'ANY', '$19.99', '$19.99', false],
    ['T-ALERT-02', 'ANY', '$19.99', '$20.99', true],
    ['T-ALERT-03', 'ANY', 'in stock', 'out of stock', true],
    ['T-ALERT-04', 'PRICE_DROP', '$19.99', '$17.50', true],
    ['T-ALERT-05', 'PRICE_DROP', '$19.99', '$25.00', false],
    ['T-ALERT-06', 'PRICE_DROP', '$19.99', '$19.99', false],
    ['T-ALERT-07', 'PRICE_DROP', '1.299,50 €', '1.199,00 €', true],
    ['T-ALERT-08', 'STOCK', 'in stock', 'out of stock', true],
    ['T-ALERT-09', 'STOCK', 'available', 'en stock', false],
    ['T-ALERT-10', 'STOCK', 'in stock', 'unknown text', true],
    ['T-ALERT-11', 'PRICE_DROP', 'gratis', '19.99', false],
    ['T-ALERT-12', 'PRICE_DROP', '1.299 €', '999 €', true],
    ['mismo importe con otro formato', 'PRICE_DROP', '$19.99', '19,99 €', false],
    ['textos no reconocidos', 'STOCK', 'Quedan 3', 'Quedan 2', true],
  ])('%s: %s, %j → %j', (_id, rule, previousValue, nextValue, notify) => {
    expect(evaluateAlert({ rule, previousValue, nextValue }).notify).toBe(notify);
  });

  it('ignora los espacios de los extremos', () => {
    expect(evaluateAlert({ rule: 'ANY', previousValue: '19.99', nextValue: ' 19.99\n' }).changed).toBe(false);
  });

  it('una subida cambia el valor sin avisar', () => {
    expect(evaluateAlert({ rule: 'PRICE_DROP', previousValue: '19.99', nextValue: '25' })).toEqual({
      changed: true,
      notify: false,
      error: null,
    });
  });

  it.each([
    ['gratis', '19.99'],
    ['19.99', 'Consultar'],
  ])('informa del precio no válido: %s → %s', (previousValue, nextValue) => {
    expect(evaluateAlert({ rule: 'PRICE_DROP', previousValue, nextValue }).error).toBe('INVALID_PRICE');
  });
});

describe('toStockState', () => {
  it.each([
    ['In Stock', 'IN_STOCK'],
    ['in_stock', 'IN_STOCK'],
    ['¡Disponible!', 'IN_STOCK'],
    ['true', 'IN_STOCK'],
    [' Sold  out. ', 'OUT_OF_STOCK'],
    ['No disponible', 'OUT_OF_STOCK'],
    ['out-of-stock', 'OUT_OF_STOCK'],
    ['0', 'OUT_OF_STOCK'],
    ['Añadir al carrito', 'UNKNOWN'],
    ['', 'UNKNOWN'],
  ])('%j → %s', (raw, state) => {
    expect(toStockState(raw)).toBe(state);
  });
});
