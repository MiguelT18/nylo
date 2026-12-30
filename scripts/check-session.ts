import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

/** Motivos por los que la sesión no debería cerrarse todavía. */
export function pendingWork(status: string, unpushed: number | null): string[] {
  const reasons: string[] = [];
  if (status.trim()) reasons.push(`Hay cambios sin confirmar:\n${status.trimEnd()}`);
  if (unpushed === null) reasons.push('La rama no tiene una rama remota asociada.');
  else if (unpushed > 0) reasons.push(`Hay ${unpushed} commit(s) sin subir.`);
  return reasons;
}

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}

function countUnpushed(): number | null {
  try {
    return Number(git('rev-list', '--count', '@{upstream}..HEAD'));
  } catch {
    return null;
  }
}

/** Claude Code envía JSON por stdin; al ejecutarlo a mano puede no haber entrada. */
function alreadyBlocked(): boolean {
  if (process.stdin.isTTY) return false;
  try {
    const input: unknown = JSON.parse(readFileSync(0, 'utf8'));
    return typeof input === 'object' && input !== null && 'stop_hook_active' in input && input.stop_hook_active === true;
  } catch {
    return false;
  }
}

// Solo se bloquea una vez: si lo pendiente es de otro agente, basta con avisar.
if (import.meta.main && !alreadyBlocked()) {
  const reasons = pendingWork(git('status', '--porcelain'), countUnpushed());
  if (reasons.length > 0) {
    console.error(
      `${reasons.join('\n')}\nConfirma y sube lo tuyo a origin/dev; si los cambios son ajenos, no los toques y avisa.`,
    );
    process.exitCode = 2;
  }
}
