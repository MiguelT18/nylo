import { useState } from 'react';
import type { Key, Translate } from '../i18n/index.ts';
import { restoreFocus } from '../lib/focus.ts';
import type { Actions } from '../lib/manage.ts';
import type { Monitor } from '../lib/monitors.ts';
import { EditDialog } from './EditProduct.tsx';
import { Icon } from './Icon.tsx';
import { Photo } from './Photo.tsx';
import { toast } from './Toast.tsx';

interface Props {
  t: Translate;
  plan: string;
  monitor: Monitor;
  actions: Actions;
}

/** La foto en la página del producto: al pulsarla se edita y se elige otra. */
export function PhotoButton({ t, plan, monitor, actions }: Props) {
  const id = `photo-button-${monitor.id}`;
  const [open, setOpen] = useState(false);

  const finish = async (done: Key | null) => {
    setOpen(false);
    if (!done) return;
    toast(t(done));
    await actions.refresh();
    restoreFocus(id);
  };

  return (
    <>
      <button id={id} className="swap" type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Photo {...monitor} />
        <span className="veil">
          <Icon name="camera" />
        </span>
        <span className="visually-hidden">{t(monitor.photo ? 'products.photoChange' : 'products.photoAdd')}</span>
      </button>
      {open && <EditDialog t={t} plan={plan} monitor={monitor} actions={actions} pickPhoto onClosed={finish} />}
    </>
  );
}
