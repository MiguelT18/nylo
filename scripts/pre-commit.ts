import { execFileSync, spawnSync } from 'node:child_process';
import { stampPrivacy } from './stamp-privacy.ts';

const DOCS_ONLY = /(?:\.md|\.pdf|\.gitkeep)$/;

/** Archivos que nunca se suben: entornos, dependencias y datos. */
export function isForbidden(path: string): boolean {
  const parts = path.split('/');
  const name = parts.at(-1) ?? '';
  const isEnv = name === '.env' || (name.startsWith('.env.') && name !== '.env.example');
  return isEnv || parts.includes('node_modules') || parts[0] === 'datos';
}

export function needsChecks(paths: string[]): boolean {
  // CHANGELOG.md es documentación, pero una prueba lo compara con package.json.
  return paths.some((path) => path === 'CHANGELOG.md' || !DOCS_ONLY.test(path));
}

function stagedFiles(filter: string): string[] {
  const args = ['diff', '--cached', '--name-only', `--diff-filter=${filter}`, '-z'];
  return execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean);
}

if (import.meta.main) {
  const forbidden = stagedFiles('d').filter(isForbidden);
  if (forbidden.length > 0) {
    console.error(`Estos archivos no se pueden subir:\n${forbidden.map((path) => `- ${path}`).join('\n')}`);
    process.exit(1);
  }
  // Al cambiar la política de privacidad, su fecha se actualiza sola.
  if (stagedFiles('ACMR').some((path) => /^landing\/src\/privacy\/\w+\.md$/.test(path)) && stampPrivacy()) {
    execFileSync('git', ['add', 'landing/src/privacy/updated.json']);
  }
  if (needsChecks(stagedFiles('ACDMRT'))) {
    for (const script of ['lint', 'typecheck', 'test']) {
      const { status } = spawnSync(`pnpm --silent run ${script}`, { shell: true, stdio: 'inherit' });
      if (status !== 0) {
        console.error(`Commit cancelado: falló «pnpm ${script}».`);
        process.exit(1);
      }
    }
  }
}
