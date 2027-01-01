import { useEffect, useState } from 'react';
import type { Translate } from '../i18n/index.ts';
import { Icon, type IconName } from './Icon.tsx';

interface Message {
  text: string;
  icon: IconName;
}

const EVENT = 'nylo-toast';
const SHOWN = 8000;

/** Avisa del resultado de una acción. Vive fuera de la fila, que puede cambiar de sitio o desaparecer. */
export const toast = (text: string, icon: IconName = 'ok') =>
  dispatchEvent(new CustomEvent<Message>(EVENT, { detail: { text, icon } }));

export function Toaster({ t }: { t: Translate }) {
  const [message, setMessage] = useState<Message | null>(null);

  useEffect(() => {
    const show = (event: Event) => setMessage((event as CustomEvent<Message>).detail);
    addEventListener(EVENT, show);
    return () => removeEventListener(EVENT, show);
  }, []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), SHOWN);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <output className="toaster">
      {message && (
        <span className="toast">
          <Icon name={message.icon} />
          {message.text}
          <button type="button" onClick={() => setMessage(null)}>
            <Icon name="close" />
            <span className="visually-hidden">{t('products.close')}</span>
          </button>
        </span>
      )}
    </output>
  );
}
