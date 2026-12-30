import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const readVersion = (path: string) => (JSON.parse(read(path)) as { version: string }).version;

const version = readVersion('package.json');

it('usa SemVer estricto', () => {
  expect(version).toMatch(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
});

it('coincide con la primera versión de CHANGELOG.md', () => {
  const heading = /^## .*$/m.exec(read('CHANGELOG.md'))?.[0];
  expect(heading).toMatch(/^## \[\d+\.\d+\.\d+\] · \d{4}-\d{2}-\d{2} · \S/);
  expect(heading).toContain(`[${version}]`);
});

it('coincide con el manifiesto de la extensión', () => {
  expect(readVersion('extension/public/manifest.json')).toBe(version);
});
