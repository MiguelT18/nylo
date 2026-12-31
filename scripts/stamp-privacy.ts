import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const file = (name: string) => new URL(`../landing/src/privacy/${name}`, import.meta.url);

/** Huella del texto, igual con saltos de línea de Windows o de Linux. */
export const policyHash = () =>
  createHash('sha256')
    .update(['es.md', 'en.md'].map((name) => readFileSync(file(name), 'utf8').replace(/\r\n/g, '\n')).join('\0'))
    .digest('hex');

export const readStamp = () => JSON.parse(readFileSync(file('updated.json'), 'utf8')) as { date: string; hash: string };

/** Pone la fecha de hoy solo si el texto cambió. Devuelve si escribió algo. */
export function stampPrivacy(now = new Date()) {
  const hash = policyHash();
  let previous = '';
  try {
    previous = readStamp().hash;
  } catch {
    // Aún no existe: se crea.
  }
  if (previous === hash) return false;
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  writeFileSync(file('updated.json'), `${JSON.stringify({ date, hash }, null, 2)}\n`);
  return true;
}

if (import.meta.main) stampPrivacy();
