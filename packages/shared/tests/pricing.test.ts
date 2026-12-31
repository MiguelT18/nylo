import { describe, expect, it } from 'vitest';
import { comparePrices, formatPrice, normalizePrice } from '../src/index.ts';

describe('normalizePrice', () => {
  it.each([
    ['T-PRICE-01', '$1,299.50', '1299.50'],
    ['T-PRICE-02', '1.299,50 €', '1299.50'],
    ['T-PRICE-03', '19,99 €', '19.99'],
    ['T-PRICE-04', '19.99', '19.99'],
    ['T-PRICE-05', '1,299 €', '1299'],
    ['T-PRICE-06', '1.299.000,00', '1299000.00'],
    ['T-PRICE-07', 'USD 1,234.00', '1234.00'],
    ['T-PRICE-08', '0,50', '0.50'],
    ['T-PRICE-09', '12', '12'],
    ['T-PRICE-10', 'gratis', null],
    ['T-PRICE-10', '', null],
    ['T-PRICE-11', '1.299 €', '1299'],
    ['T-PRICE-12', '1.299.000', '1299000'],
    ['T-PRICE-13', '1 299,50 €', '1299.50'],
    ['T-PRICE-14', '0.299', '0.299'],
    ['T-PRICE-15', '1.29.9', null],
    ['T-PRICE-16', '19,9 €', '19.9'],
    ['T-PRICE-17', '19,99 € 29,99 €', null],
    ['T-PRICE-17', '19,9929,99', null],
    ['T-PRICE-17', '$19.99 (-20%)', null],
    ['T-PRICE-17', '$15\n100', null],
    ['T-PRICE-17', '29\r\n100 reseñas', null],
    ['T-PRICE-17', 'Talla 42\t150 €', null],
    ['T-PRICE-18', 'Rs.1,29,999.00', '129999.00'],
    ['T-PRICE-19', "CHF 1'299.50", '1299.50'],
    ['T-PRICE-20', '€ 1.299,-', '1299'],
    ['T-PRICE-21', '379€95', '379.95'],
    ['T-PRICE-21', '1 299€95 TTC', '1299.95'],
    ['T-PRICE-21', 'Prix : 1.299€95', '1299.95'],
    ['T-PRICE-21', '0€42', '0.42'],
    ['T-PRICE-21', '£19$99', null],
    ['T-PRICE-22', '10€20€', null],
    ['T-PRICE-22', '50€10%', null],
    ['T-PRICE-22', '5€10 unidades', null],
    ['T-PRICE-22', '2 x 5€10', null],
    ['T-PRICE-22', '379€955', null],
    ['T-PRICE-22', '379€95 299€95', null],
    ['T-PRICE-22', '379€\n95', null],
    ['espacio duro', '1\u00A0299,50\u00A0€', '1299.50'],
    ['espacio fino', '1\u2009299 €', '1299'],
    ['espacio estrecho', '1\u202F299 €', '1299'],
    ['texto alrededor', 'Desde 19,99 €', '19.99'],
    ['sin parte entera', '$.99', '0.99'],
    ['ceros a la izquierda', '007', '7'],
    ['miles mal agrupados', '12,34.50', null],
    ['solo separadores', '., €', null],
  ])('%s: %j → %j', (_id, raw, expected) => {
    expect(normalizePrice(raw)).toBe(expected);
  });
});

describe('comparePrices', () => {
  it.each([
    ['17.50', '19.99', -1],
    ['19.9', '19.90', 0],
    ['999', '1299', -1],
    ['0.30', '0.3000000000000000001', -1],
    ['9007199254740993', '9007199254740992', 1],
  ])('%s frente a %s → %i', (a, b, expected) => {
    expect(comparePrices(a, b)).toBe(expected);
  });
});

describe('formatPrice', () => {
  it.each([
    ['1299.50', '1\u202F299,50', '1,299.50'],
    ['1299000', '1\u202F299\u202F000', '1,299,000'],
    ['19.99', '19,99', '19.99'],
    ['999', '999', '999'],
  ])('%s', (price, es, en) => {
    expect(formatPrice(price, 'es')).toBe(es);
    expect(formatPrice(price, 'en')).toBe(en);
    expect(normalizePrice(es)).toBe(price);
  });
});
