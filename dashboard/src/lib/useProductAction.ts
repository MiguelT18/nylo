import { useState } from 'react';
import { toast } from '../components/Toast.tsx';
import type { Translate } from '../i18n/index.ts';
import { restoreFocus } from './focus.ts';
import { showWhereItWent } from './landing.ts';
import { type Actions, manageProblem } from './manage.ts';
import type { Monitor } from './monitors.ts';

const RESULT_ICONS = { ok: 'ok', failed: 'error', wait: 'pending', paused: 'paused' } as const;

/** Lo que se hace con un producto sin abrir nada: revisarlo, pausarlo o reanudarlo. Cuenta el resultado en un aviso. */
export function useProductAction(t: Translate, monitor: Monitor, actions: Actions, button: string) {
  const [busy, setBusy] = useState<'check' | 'status' | null>(null);

  const run = async (kind: 'check' | 'status', work: () => Promise<void>) => {
    if (busy) return;
    setBusy(kind);
    try {
      await work();
      await actions.refresh();
      if (kind === 'status') showWhereItWent(monitor.id);
    } catch (error) {
      toast(t(manageProblem(error)), 'error');
    }
    setBusy(null);
    // Si la fila se fue a otro grupo, la página ya va hacia ella con suavidad.
    restoreFocus(button, { preventScroll: kind === 'status' });
  };

  const { check } = actions;
  return {
    busy,
    check:
      check &&
      (() =>
        run('check', async () => {
          const result = await check(monitor.id);
          toast(t(`check.${result}`), RESULT_ICONS[result]);
        })),
    toggle: () =>
      run('status', async () => {
        const paused = monitor.status === 'PAUSED';
        await actions.update(monitor.id, { status: paused ? 'ACTIVE' : 'PAUSED' });
        toast(t(paused ? 'products.resumedDone' : 'products.pausedDone'), paused ? 'ok' : 'paused');
      }),
  };
}
