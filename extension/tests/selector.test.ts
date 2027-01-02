import { parseHTML } from 'linkedom';
import { describe, expect, it } from 'vitest';
import { isPlainSelector } from '../../packages/shared/src/index.ts';
import { parsePage } from '../../supabase/functions/_shared/store/read-page.ts';
import { guessTitle, isShopify, readElement, resolveTarget } from '../src/content/reading.ts';
import { buildSelector } from '../src/content/selector.ts';

const load = (body: string, head = '') =>
  parseHTML(`<!doctype html><html><head>${head}</head><body>${body}</body></html>`).document as unknown as Document;

/** El elemento marcado con `data-x` en el ejemplo; la marca no cuenta como atributo estable. */
function marked(page: Document): Element {
  const element = page.querySelector('[data-x]');
  if (!element) throw new Error('falta data-x');
  return element;
}

describe('buildSelector', () => {
  it.each([
    ['id', '<b id="price" data-x>1 €</b>', '#price'],
    ['microdatos', '<b itemprop="price" class="a" data-x>1 €</b>', 'b[itemprop="price"]'],
    ['clase con sentido', '<b class="bold product-price" data-x>1 €</b><b class="bold">2 €</b>', 'b.product-price'],
    ['antecesor con nombre', '<div class="main"><b class="price" data-x>1 €</b></div><div class="related"><b class="price">2 €</b></div>', 'div.main b.price'],
    ['clase del compilador', '<p class="css-1ab2c3"><b class="Price__x9Yz1" data-x>1 €</b></p><p>2</p>', 'p:nth-of-type(1) > b'],
    ['id con número de producto', '<i id="price-48213" class="price" data-x>1 €</i>', 'i.price'],
  ])('%s', (_, body, expected) => {
    const page = load(body);
    const selector = buildSelector(marked(page));
    expect(selector).toMatch(new RegExp(`${expected.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
    expect([...page.querySelectorAll(selector ?? '')]).toEqual([marked(page)]);
  });

  it.each(['in-stock', 'out-of-stock', 'is-available', 'price--sale', 'sold-out'])(
    'no se apoya en `%s`, que cambia con el dato',
    (name) => {
      const selector = buildSelector(marked(load(`<div id="box"><b class="${name}" data-x>En stock</b></div>`)));
      expect(selector).toBe('#box > b');
    },
  );

  it('distingue dos elementos iguales por su posición', () => {
    const page = load('<ul class="list"><li><b>1 €</b></li><li><b data-x>1 €</b></li></ul>');
    expect(buildSelector(marked(page))).toBe('ul.list > li:nth-of-type(2) > b');
  });
});

const at = (body: string) => resolveTarget(marked(load(body)));

describe('resolveTarget', () => {
  it.each([
    ['la parte entera', '<p><span data-x>19</span><span>,99</span> <span>€</span></p>', '19,99 €', '19.99'],
    ['los céntimos', '<p><span>19</span><span data-x>,99</span> <span>€</span></p>', '19,99 €', '19.99'],
    ['la moneda', '<p>$<b>1,299.00</b><i data-x>USD</i></p>', '$1,299.00USD', '1299.00'],
    ['la etiqueta', '<p><i data-x>Precio:</i> <b>19,99 €</b></p>', '19,99 €', '19.99'],
  ])('al señalar %s elige el precio entero', (_, body, text, amount) => {
    const target = at(body);
    expect(target.text).toBe(text);
    expect(target.reading).toMatchObject({ kind: 'price', amount });
  });

  it('no vigila medio precio si los céntimos van sueltos', () => {
    for (const body of ['<p>$<b data-x>15</b><sup>99</sup></p>', '<p><b data-x>$15</b> <sup>99</sup></p>']) {
      expect(at(body)).toMatchObject({ reading: { kind: 'unknown' }, doubt: 'selector.split' });
    }
  });

  it('elige el precio nuevo y no el tachado de al lado', () => {
    expect(at('<p><del>25,00 €</del> <ins data-x>19,99 €</ins></p>').text).toBe('19,99 €');
    expect(at('<p><del>25</del><ins data-x>19</ins></p>').doubt).toBeNull();
  });

  it('no sale del precio cuando alrededor hay más cosas', () => {
    expect(at('<div><b data-x>19,99 €</b><p>Envío en 24 h</p></div>').text).toBe('19,99 €');
  });

  it('no duda por los céntimos sueltos de otro precio', () => {
    expect(at('<div><b data-x>89,90 €</b><p>$<b>15</b><sup>99</sup></p></div>').text).toBe('89,90 €');
  });

  it('lee el stock con su número', () => {
    expect(at('<p>Stock: <b data-x>5</b></p>').reading).toEqual({ kind: 'stock', state: 'IN_STOCK' });
  });

  it('dice por qué no entiende', () => {
    expect(at('<i data-x></i>').doubt).toBe('selector.empty');
    expect(at('<p data-x>10 € 20 €</p>').doubt).toBe('selector.several');
    expect(at(`<p data-x>${'palabra '.repeat(20)}</p>`).doubt).toBe('selector.tooLong');
    expect(at('<p data-x>Envío rápido</p>').doubt).toBe('selector.unclear');
  });
});

it('lee lo mismo de nuevo con el selector guardado', () => {
  const page = load('<div class="box"><p class="price"><span data-x>1.299</span><span>,50</span> €</p></div><p class="price">3 €</p>');
  const { element, text } = resolveTarget(marked(page));
  const saved = page.querySelector(buildSelector(element) ?? '');
  expect(saved && readElement(saved).text).toBe(text);
});

it('reconoce una tienda Shopify por lo que carga', () => {
  const shop = '<script src="https://tienda.test/cdn/shop/t/1/theme.js"></script>';
  expect(isShopify(load('', shop), 'tienda.test')).toBe(true);
  expect(isShopify(load(''), 'ejemplo.myshopify.com')).toBe(true);
  expect(isShopify(load('<p>shopify</p>'), 'tienda.test')).toBe(false);
});

it('propone el nombre del producto', () => {
  const og = '<meta property="og:title" content="Teclado K2 | Tienda"><title>Tienda</title>';
  expect(guessTitle(load('<h1> Teclado\n K2 </h1>', og))).toBe('Teclado K2');
  expect(guessTitle(load('<h1>Tienda</h1><h1>Teclado K2</h1>', og))).toBe('Teclado K2 | Tienda');
  expect(guessTitle(load('', '<title>Teclado</title>'))).toBe('Teclado');
});

it('el motor de revisión lee con cada selector el mismo dato', () => {
  const body = `
    <div class="main"><b class="price">10 €</b><span itemprop="price">11 €</span></div>
    <table><tr><td>a</td><td>12 €</td></tr></table>
    <section><p>x</p><p>13 € <!-- nota --></p></section><div class="related"><b class="price">14 €</b></div>`;
  // El navegador añade `tbody` al escribir la tabla; linkedom, no.
  const page = load(body.replace('<table><tr>', '<table><tbody><tr>'));
  const read = parsePage(`<!doctype html><body>${body}</body>`);
  for (const element of page.querySelectorAll('b, span, td, section p')) {
    const selector = buildSelector(element) ?? '';
    expect(isPlainSelector(selector), selector).toBe(true);
    expect(read(selector)).toBe(element.textContent?.trim());
  }
});
