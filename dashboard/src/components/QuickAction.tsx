import { useState } from 'react';
import type { Translate } from '../i18n/index.ts';
import { restoreFocus } from '../lib/focus.ts';
import { type Actions, manageProblem } from '../lib/manage.ts';
import type { Monitor } from '../lib/monitors.ts';
import { Icon } from './Icon.tsx';
import { toast } from './Toast.tsx';

interface Props {
  t: Translate;
  monitor: Monitor;
  actions: Actions;
  /** Es lo principal que se puede hacer ahí. */
  main?: boolean;
}

const RESULT_ICONS = { ok: 'ok', failed: 'error', wait: 'pending', paused: 'paused' } as const;

/** Lo que más falta hace con un producto: «Revisar ahora» o, si está en pausa, «Reanudar». */
export function QuickAction({ t, monitor, actions, main = false }: Props) {
  const [busy, setBusy] = useState(false);
  const paused = monitor.status === 'PAUSED';
  const button = `quick-${monitor.id}`;
  const { check } = actions;
  if (!paused && !check) return null;

  const act = async () => {
    setBusy(true);
    try {
      if (paused) {
        await actions.update(monitor.id, { status: 'ACTIVE' });
        toast(t('products.resumedDone'));
      } else if (check) {
        const result = await check(monitor.id);
        toast(t(`check.${result}`), RESULT_ICONS[result]);
      }
      await actions.refresh();
    } catch (error) {
      toast(t(manageProblem(error)), 'error');
    }
    setBusy(false);
    restoreFocus(button);
  };

  return (
    <button
      id={button}
      className={main ? 'button' : 'button button-quiet'}
      type="button"
      // No `disabled`: perdería el foco mientras se revisa.
      aria-disabled={busy}
      onClick={() => !busy && void act()}
    >
      <Icon name={paused ? 'play' : 'refresh'} spin={busy && !paused} />
      {t(paused ? 'monitors.resume' : busy ? 'check.busy' : 'monitors.checkNow')}
      <span className="visually-hidden">{monitor.title}</span>
    </button>
  );
}
