import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fillPolicy, missingForProduction, REQUIRED } from '../src/lib/privacy.ts';

const read = (lang: string) => readFileSync(new URL(`../src/privacy/${lang}.md`, import.meta.url), 'utf8');
const shape = (text: string) => text.split('\n').flatMap((line) => /^(#+|-|\|)/.exec(line)?.[0] ?? []);

describe('política de privacidad', () => {
  it('tiene las mismas secciones, listas y filas en es y en', () => {
    expect(shape(read('en'))).toEqual(shape(read('es')));
  });

  it.each(['es', 'en'])('la versión %s deja sitio a los datos del responsable y no los incluye', (lang) => {
    const text = read(lang);
    expect(text.match(/OWNER_NAME|OWNER_ADDRESS/g)).toEqual(['OWNER_NAME', 'OWNER_ADDRESS']);
    expect(text).not.toMatch(/\[[A-ZÓ ]+\]/);
  });

  it('escapa los datos al ponerlos', () => {
    expect(fillPolicy('<p>OWNER_NAME</p>', { OWNER_NAME: 'A & <B> $&' })).toBe('<p>A &amp; &lt;B&gt; $&amp;</p>');
  });

  it('dice qué falta para publicar', () => {
    const full = { ...Object.fromEntries(REQUIRED.map((name) => [name, 'x'])), PUBLIC_PRIVACY_DATE: '2027-01-05' };
    expect(missingForProduction(full)).toEqual([]);
    expect(missingForProduction({ ...full, PUBLIC_LEGAL_NAME: '' })).toEqual(['PUBLIC_LEGAL_NAME']);
    expect(missingForProduction({ ...full, PUBLIC_PRIVACY_DATE: '5/1/2027' })).toHaveLength(1);
  });
});
