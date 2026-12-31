import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { policyHash, readStamp } from '../../scripts/stamp-privacy.ts';
import { fillPolicy, missingForProduction, nameController, REQUIRED } from '../src/lib/privacy.ts';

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
    const full = Object.fromEntries(REQUIRED.map((name) => [name, 'x']));
    expect(missingForProduction(full)).toEqual([]);
    expect(missingForProduction({ ...full, PUBLIC_LEGAL_NAME: '' })).toEqual(['PUBLIC_LEGAL_NAME']);
  });

  it('no deja huecos si faltan los datos del responsable', () => {
    const html = '<p>Hola</p>\n<p>Es OWNER_NAME, en OWNER_ADDRESS.</p>\n<p>Fin</p>';
    expect(nameController(html, {}, 'Quien lo hace.')).toBe('<p>Hola</p>\n<p>Quien lo hace.</p>\n<p>Fin</p>');
    expect(nameController(html, { name: 'Ana', address: 'Lima' }, '')).toContain('Es Ana, en Lima.');
  });

  it('la fecha corresponde al texto actual (si falla: node scripts/stamp-privacy.ts)', () => {
    expect(readStamp().hash).toBe(policyHash());
    expect(readStamp().date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
