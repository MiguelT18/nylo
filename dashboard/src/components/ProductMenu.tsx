import { type KeyboardEvent, useId, useRef, useState } from 'react';
import type { Key, Translate } from '../i18n/index.ts';
import { restoreFocus } from '../lib/focus.ts';
import type { Actions } from '../lib/manage.ts';
import type { Monitor } from '../lib/monitors.ts';
import { useProductAction } from '../lib/useProductAction.ts';
import { DeleteDialog } from './DeleteProduct.tsx';
import { EditDialog } from './EditProduct.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { toast } from './Toast.tsx';

interface Props {
  t: Translate;
  plan: string;
  monitor: Monitor;
  actions: Actions;
  /** Al lado ya está `QuickAction`: no se repite lo que hace. */
  besideQuick?: boolean;
  /** Después de eliminarlo, si hay que salir de la página. */
  onRemoved?: () => void;
}

interface Item {
  text: Key;
  icon: IconName;
  act: () => unknown;
  danger?: boolean;
}

/** Los tres puntos de un producto, con todo lo que se puede hacer con él. */
export function ProductMenu({ t, plan, monitor, actions, besideQuick = false, onRemoved }: Props) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  const byKeyboard = useRef(false);
  const trigger = `menu-${monitor.id}`;
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const { busy, check, toggle } = useProductAction(t, monitor, actions, trigger);
  const paused = monitor.status === 'PAUSED';

  const items: Item[] = [
    { text: 'products.edit', icon: 'edit', act: () => setDialog('edit') },
    ...(check && !paused && !besideQuick ? [{ text: 'monitors.checkNow', icon: 'refresh', act: check } as const] : []),
    ...(paused
      ? besideQuick
        ? []
        : [{ text: 'monitors.resume', icon: 'play', act: toggle } as const]
      : [{ text: 'monitors.pause', icon: 'paused', act: toggle } as const]),
    { text: 'monitors.delete', icon: 'trash', act: () => setDialog('delete'), danger: true },
  ];

  const finish = async (done: Key | null) => {
    setDialog(null);
    if (!done) return;
    toast(t(done));
    if (done === 'products.deleted') onRemoved?.();
    await actions.refresh();
    restoreFocus(trigger);
  };

  const move = (event: KeyboardEvent) => {
    const options = [...(menu.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
    const now = options.indexOf(document.activeElement as HTMLElement);
    const next = { ArrowDown: now + 1, ArrowUp: Math.max(now, 0) - 1, Home: 0, End: -1 }[event.key];
    if (event.key === 'Tab') menu.current?.hidePopover();
    if (next === undefined) return;
    event.preventDefault();
    options.at(next % options.length)?.focus();
  };

  return (
    <>
      <button
        id={trigger}
        className="button button-quiet more"
        type="button"
        aria-haspopup="menu"
        // No `disabled`: perdería el foco mientras se revisa.
        aria-disabled={busy !== null}
        popoverTarget={busy ? undefined : id}
        // Un clic que viene del teclado no cuenta pulsaciones.
        onClick={({ detail }) => {
          byKeyboard.current = detail === 0;
        }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' || busy) return;
          event.preventDefault();
          // Como con Intro: así el menú queda anclado al botón.
          event.currentTarget.click();
        }}
      >
        <Icon name={busy === 'check' ? 'refresh' : 'more'} spin={busy === 'check'} />
        <span className="visually-hidden">
          {busy === 'check' ? t('check.busy') : t('products.options')} {monitor.title}
        </span>
      </button>
      <div
        ref={menu}
        id={id}
        className="menu"
        role="menu"
        popover="auto"
        tabIndex={-1}
        aria-labelledby={trigger}
        onKeyDown={move}
        onToggle={({ newState }) => {
          if (newState !== 'open') return;
          // Con ratón no se marca ninguna opción: parecería ya elegida. Las flechas funcionan igual.
          const first = byKeyboard.current && menu.current?.querySelector<HTMLElement>('[role=menuitem]');
          (first || menu.current)?.focus();
        }}
      >
        {items.map(({ text, icon, act, danger }) => (
          <button
            key={text}
            className={danger ? 'danger' : undefined}
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              // Antes de nada: devuelve el foco a los tres puntos, y el diálogo lo devolverá ahí.
              menu.current?.hidePopover();
              act();
            }}
          >
            <span className="spot">
              <Icon name={icon} />
            </span>
            {t(text)}
          </button>
        ))}
      </div>
      {dialog === 'edit' && <EditDialog t={t} plan={plan} monitor={monitor} actions={actions} onClosed={finish} />}
      {dialog === 'delete' && <DeleteDialog t={t} monitor={monitor} actions={actions} onClosed={finish} />}
    </>
  );
}
