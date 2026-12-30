import { readFileSync } from 'node:fs';

const TYPES = 'feat|fix|perf|refactor|docs|test|build|ci|chore|style|revert';
const HEADER = new RegExp(`^(?:${TYPES})(?:\\([a-z0-9-]+\\))?!?: (?<description>\\S.*)$`);
const GENERATED = /^(?:Merge |Revert "|fixup! |squash! )/;
const MAX_LENGTH = 72;

/** Devuelve los problemas del mensaje; una lista vacía significa que es válido. */
export function validateCommitMessage(message: string): string[] {
  const lines = message.split(/\r?\n/).filter((line) => !line.startsWith('#'));
  const header = lines[0] ?? '';
  if (GENERATED.test(header)) return [];

  const errors: string[] = [];
  const description = HEADER.exec(header)?.groups?.description;

  if (description === undefined) {
    errors.push('La primera línea debe ser «tipo(ámbito): descripción», con un tipo de Conventional Commits.');
  } else {
    if (/^\p{Lu}/u.test(description)) errors.push('La descripción empieza en minúscula.');
    if (description.endsWith('.')) errors.push('La descripción no lleva punto final.');
  }
  if (header.length > MAX_LENGTH) {
    errors.push(`La primera línea tiene ${header.length} caracteres; el máximo es ${MAX_LENGTH}.`);
  }
  if (lines[1]?.trim()) errors.push('Deja una línea en blanco entre la primera línea y el cuerpo.');
  return errors;
}

if (import.meta.main) {
  const path = process.argv[2];
  if (!path) throw new Error('Uso: node scripts/commit-message.ts <archivo>');
  const errors = validateCommitMessage(readFileSync(path, 'utf8'));
  if (errors.length > 0) {
    console.error(`Mensaje de commit no válido:\n${errors.map((error) => `- ${error}`).join('\n')}`);
    process.exitCode = 1;
  }
}
