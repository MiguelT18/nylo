import type { Translate } from '../i18n/index.ts';
import type { Actions } from '../lib/manage.ts';
import type { Monitor } from '../lib/monitors.ts';
import { useProductAction } from '../lib/useProductAction.ts';
import { Icon } from './Icon.tsx';

interface Props {
  t: Translate;
  monitor: Monitor;
  actions: Actions;
  /** Es lo principal que se puede hacer ahí. */
  main?: boolean;
}

/** Lo que más falta hace con un producto: «Revisar ahora» o, si está en pausa, «Reanudar». */
export function QuickAction({ t, monitor, actions, main = false }: Props) {
  const button = `quick-${monitor.id}`;
  const { busy, check, toggle } = useProductAction(t, monitor, actions, button);
  const paused = monitor.status === 'PAUSED';
  const act = paused ? toggle : check;
  if (!act) return null;

  return (
    <button
      id={button}
      className={main ? 'button' : 'button button-quiet'}
      type="button"
      // No `disabled`: perdería el foco mientras se revisa.
      aria-disabled={busy !== null}
      onClick={() => void act()}
    >
      <Icon name={paused ? 'play' : 'refresh'} spin={busy === 'check'} />
      {t(paused ? 'monitors.resume' : busy ? 'check.busy' : 'monitors.checkNow')}
      <span className="visually-hidden">{monitor.title}</span>
    </button>
  );
}
