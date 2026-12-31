import { describe, expect, it } from 'vitest';
import en from '../src/i18n/en.json';
import es from '../src/i18n/es.json';

describe('diccionarios i18n', () => {
  it('tienen las mismas claves', () => {
    expect(new Set(Object.keys(en))).toEqual(new Set(Object.keys(es)));
  });

  it('no tienen textos vacíos', () => {
    for (const text of [...Object.values(es), ...Object.values(en)]) expect(text.trim()).not.toBe('');
  });
});
