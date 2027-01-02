import { expect, it } from 'vitest';
import { toPageUrl } from '../src/index.ts';

it.each([
  ['https://tienda.test/p/1?utm_source=x&talla=42&gclid=9#fotos', 'https://tienda.test/p/1?talla=42'],
  ['https://tienda.test/p/1?utm_source=x', 'https://tienda.test/p/1'],
  ['https://ana:clave@tienda.test/p', 'https://tienda.test/p'],
  ['http://tienda.test:8080/p?q=a%20b', 'http://tienda.test:8080/p?q=a%20b'],
  ['chrome://extensions', null],
  ['file:///C:/a.html', null],
  ['tienda.test', null],
])('%s → %s', (raw, expected) => {
  expect(toPageUrl(raw)).toBe(expected);
});
