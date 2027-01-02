import { useId, useRef, useState } from 'react';
import type { Key, Translate } from '../i18n/index.ts';
import { type Actions, manageProblem } from '../lib/manage.ts';
import type { Monitor } from '../lib/monitors.ts';
import { Confirm } from './Confirm.tsx';
import { Dialog, type DialogHandle } from './Dialog.tsx';

interface Props {
  t: Translate;
  monitor: Monitor;
  actions: Actions;
  onClosed: (done: Key | null) => void;
}

/** La pregunta antes de eliminar un producto. */
export function DeleteDialog({ t, monitor, actions, onClosed }: Props) {
  const dialog = useRef<DialogHandle>(null);
  const done = useRef<Key | null>(null);
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Key | null>(null);

  const remove = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await actions.remove(monitor.id);
      done.current = 'products.deleted';
      dialog.current?.close();
    } catch (error) {
      setProblem(manageProblem(error));
      setBusy(false);
    }
  };

  return (
    <Dialog t={t} ref={dialog} labelledBy={id} onClosed={() => onClosed(done.current)}>
      <Confirm
        id={id}
        title={t('products.deleteTitle')}
        name={monitor.title}
        help={t('products.deleteHelp')}
        stay={t('common.cancel')}
        go={t('monitors.delete')}
        icon="trash"
        busy={busy}
        onStay={() => dialog.current?.close()}
        onGo={() => void remove()}
      >
        <p role="alert">{problem && t(problem)}</p>
      </Confirm>
    </Dialog>
  );
}
