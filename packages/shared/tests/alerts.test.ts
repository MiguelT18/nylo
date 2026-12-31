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
    ['T-ALERT-10', 'STOCK', 'in stock', 'unknown text', false],
    ['T-ALERT-13', 'STOCK', 'Quantité en stock : 6', 'Rupture', true],
    ['T-ALERT-13', 'STOCK', 'Lagervara, 8 st.', 'Lagervara, 7 st.', false],
    ['T-ALERT-11', 'PRICE_DROP', 'gratis', '19.99', false],
    ['T-ALERT-12', 'PRICE_DROP', '1.299 €', '999 €', true],
    ['mismo importe con otro formato', 'PRICE_DROP', '$19.99', '19,99 €', false],
    ['textos no reconocidos', 'STOCK', 'Quedan 3', 'Quedan 2', false],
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

  // T-ALERT-14: con una lectura dudosa se conserva la última buena; si se
  // perdiera, el siguiente cambio real no avisaría.
  it.each<[AlertRule, string, string, boolean, string]>([
    ['PRICE_DROP', '19.99', 'Consultar', false, 'INVALID_PRICE'],
    ['PRICE_DROP', 'gratis', '19.99', true, 'INVALID_PRICE'],
    ['STOCK', 'En stock', 'Consultar', false, 'UNKNOWN_STOCK'],
    ['STOCK', 'Consultar', 'En stock', true, 'UNKNOWN_STOCK'],
  ])('no adivina: %s, %s → %s', (rule, previousValue, nextValue, changed, error) => {
    expect(evaluateAlert({ rule, previousValue, nextValue })).toEqual({ changed, notify: false, error });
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
    // Textos vistos en tiendas reales (T-013).
    ['Sofort lieferbar', 'IN_STOCK'],
    ['Sofort verfügbar · 100+ Stück · 1-3 Tage', 'IN_STOCK'],
    ['Artikel aktuell nicht lieferbar', 'OUT_OF_STOCK'],
    ['1 seul(e) en stock !', 'IN_STOCK'],
    ['Quantité en stock : 6', 'IN_STOCK'],
    ['Rupture\nAlerte disponibilité', 'OUT_OF_STOCK'],
    ['\uE5CA\nÚltimas unidades en stock', 'IN_STOCK'],
    ['Lagervara, 8 st.', 'IN_STOCK'],
    ['Slut i lager', 'OUT_OF_STOCK'],
    ['In stock for delivery', 'IN_STOCK'],
    ['Out of stock for delivery', 'OUT_OF_STOCK'],
    ['En stock, disponible inmediatamente', 'IN_STOCK'],
    // Otros idiomas y cantidades.
    ['Non disponibile', 'OUT_OF_STOCK'],
    ['Disponível', 'IN_STOCK'],
    ['Esgotado', 'OUT_OF_STOCK'],
    ['Niet op voorraad', 'OUT_OF_STOCK'],
    ['Quedan 3 en stock', 'IN_STOCK'],
    ['Más de 1.000 unidades en stock', 'IN_STOCK'],
    ['Stock: 5', 'IN_STOCK'],
    ['Stock: 0', 'OUT_OF_STOCK'],
    ['0 en stock', 'OUT_OF_STOCK'],
    // Ante la duda, no se adivina.
    ['', 'UNKNOWN'],
    ['Añadir al carrito', 'UNKNOWN'],
    ['Notificarme cuando esté disponible', 'UNKNOWN'],
    ['Pronto disponible', 'UNKNOWN'],
    ['Disponible en 2 semanas', 'UNKNOWN'],
    ['Disponible en 3-5 días', 'UNKNOWN'],
    ['Disponible bajo pedido', 'UNKNOWN'],
    ['Lieferbar ab 14.01.', 'UNKNOWN'],
    ['Lieferzeit 1-3 Werktage', 'UNKNOWN'],
    ['Not currently available', 'UNKNOWN'],
    ['Backorder', 'UNKNOWN'],
    ['¿En stock?', 'UNKNOWN'],
    ['En stock / Agotado', 'UNKNOWN'],
    ['Agotado, 3 unidades', 'UNKNOWN'],
    ['Ver stock en tiendas', 'UNKNOWN'],
    ['Talla 42 en stock', 'UNKNOWN'],
    ['En stock: 3 de 10', 'UNKNOWN'],
    ['En stock: -2', 'UNKNOWN'],
    ['Stock', 'UNKNOWN'],
    ['Lagervara', 'UNKNOWN'],
    ['Quedan 3', 'UNKNOWN'],
    ['Lagernde Alternativen', 'UNKNOWN'],
    ['在庫あり', 'UNKNOWN'],
  ])('%j → %s', (raw, state) => {
    expect(toStockState(raw)).toBe(state);
  });
});
