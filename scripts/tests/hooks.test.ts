import { describe, expect, it } from 'vitest';
import { pendingWork } from '../check-session.ts';
import { validateCommitMessage } from '../commit-message.ts';
import { isForbidden, needsChecks } from '../pre-commit.ts';

describe('validateCommitMessage', () => {
  it.each([
    'feat(extension): detectar producto de Shopify por json',
    'fix: no duplicar avisos',
    'feat(shared)!: cambiar el formato de precios\n\nBREAKING CHANGE: usa el nuevo formato',
    'Merge branch \'dev\'',
    'Revert "feat: algo"',
    `docs: ${'a'.repeat(66)}`,
  ])('acepta %j', (message) => {
    expect(validateCommitMessage(message)).toEqual([]);
  });

  it.each([
    '',
    'cambios varios',
    'feature: tipo desconocido',
    'feat(Extension): ámbito en mayúscula',
    'fix: Empieza en mayúscula',
    'fix: Ámbito con tilde inicial',
    'fix: termina en punto.',
    'fix: sin línea en blanco\ncuerpo',
    `docs: ${'a'.repeat(67)}`,
  ])('rechaza %j', (message) => {
    expect(validateCommitMessage(message)).toHaveLength(1);
  });
});

describe('pre-commit', () => {
  it.each(['.env', 'supabase/functions/.env', '.env.local', 'extension/node_modules/x.js', 'datos/a.csv'])(
    'bloquea %s',
    (path) => expect(isForbidden(path)).toBe(true),
  );

  it.each(['.env.example', 'docs/datos/a.md', 'extension/src/env.ts'])('permite %s', (path) =>
    expect(isForbidden(path)).toBe(false),
  );

  it('omite las comprobaciones si solo cambia documentación', () => {
    expect(needsChecks(['README.md', 'docs/estado.md'])).toBe(false);
    expect(needsChecks(['README.md', 'package.json'])).toBe(true);
    expect(needsChecks(['CHANGELOG.md'])).toBe(true);
  });
});

describe('pendingWork', () => {
  it('no avisa con todo confirmado y subido', () => {
    expect(pendingWork('', 0)).toEqual([]);
  });

  it('avisa de cambios, commits sin subir o falta de rama remota', () => {
    expect(pendingWork(' M README.md\n', 2)).toHaveLength(2);
    expect(pendingWork('', null)).toHaveLength(1);
  });
});
