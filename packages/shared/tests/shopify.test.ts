import { describe, expect, it } from 'vitest';
import { normalizeProductUrl, parseShopifyProduct, toProductJsonUrl } from '../src/index.ts';

describe('URL de producto', () => {
  it.each([
    ['https://tienda.com/products/camisa-azul', 'https://tienda.com/products/camisa-azul'],
    [' https://tienda.com/products/camisa-azul/?variant=12&utm=x#fotos ', 'https://tienda.com/products/camisa-azul'],
    ['https://tienda.com/collections/verano/products/camisa', 'https://tienda.com/products/camisa'],
    ['https://tienda.com/en-us/products/camisa', 'https://tienda.com/en-us/products/camisa'],
    ['https://tienda.com/es/collections/x/products/camisa.json', 'https://tienda.com/es/products/camisa'],
    ['https://user:pass@tienda.com/products/camisa', 'https://tienda.com/products/camisa'],
    ['https://tienda.com/products/ni%C3%B1o', 'https://tienda.com/products/ni%C3%B1o'],
  ])('%s', (raw, expected) => {
    expect(normalizeProductUrl(raw)).toBe(expected);
    expect(toProductJsonUrl(raw)).toBe(`${expected}.json`);
  });

  it.each([
    'https://tienda.com/',
    'https://tienda.com/products',
    'https://tienda.com/products/camisa/reviews',
    'https://tienda.com/blog/products/camisa',
    'javascript:alert(1)//products/x',
    'ftp://tienda.com/products/camisa',
    'camisa',
    '',
  ])('rechaza %j', (raw) => {
    expect(toProductJsonUrl(raw)).toBeNull();
  });
});

describe('parseShopifyProduct', () => {
  const variant = { id: 42, price: '19.99', available: true };
  const product = (changes: object = {}) => ({ product: { title: ' Ejemplo ', variants: [variant], ...changes } });

  it('lee la primera variante', () => {
    expect(parseShopifyProduct(product({ variants: [variant, { id: 43, price: '5.00' }] }))).toEqual({
      title: 'Ejemplo',
      price: '19.99',
      available: true,
      variantId: '42',
    });
  });

  it('no inventa la disponibilidad si no viene', () => {
    expect(parseShopifyProduct(product({ variants: [{ id: 42, price: '19.99' }] }))?.available).toBeNull();
  });

  it.each([
    [null],
    ['<html>'],
    [{}],
    [{ product: null }],
    [product({ title: '' })],
    [product({ variants: [] })],
    [product({ variants: 'x' })],
    [product({ variants: [{ ...variant, price: 1999 }] })],
    [product({ variants: [{ ...variant, price: 'gratis' }] })],
    [product({ variants: [{ price: '19.99' }] })],
  ])('rechaza %j', (json) => {
    expect(parseShopifyProduct(json)).toBeNull();
  });
});
