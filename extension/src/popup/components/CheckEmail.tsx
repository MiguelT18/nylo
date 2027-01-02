import type { Locale } from '@nylo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import type { Key, Translate } from '../../i18n/index.ts';
import { readPendingLink, secondsToResend, sendMagicLink, type PendingLink } from '../../lib/auth.ts';
import { ErrorMessage } from './ErrorMessage.tsx';
import { Tag } from './Tag.tsx';

interface Props {
  t: Translate;
  language: Locale;
  client: SupabaseClient;
  pending: PendingLink;
  onSent: (pending: PendingLink | null) => void;
  onChangeEmail: () => void;
}

export function CheckEmail({ t, language, client, pending, onSent, onChangeEmail }: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<Key | null>(null);
  const [sending, setSending] = useState(false);
  const seconds = secondsToResend(pending.sentAt, now);
  const waiting = seconds > 0;
  const title = useRef<HTMLHeadingElement>(null);

  // La pantalla cambió entera: quien usa lector de pantalla oye el título nuevo.
  useEffect(() => title.current?.focus(), []);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const resend = async () => {
    if (waiting || sending) return;
    setError(null);
    setSending(true);
    const failure = await sendMagicLink(client, pending.email, language).catch((): Key => 'common.error');
    setSending(false);
    setNow(Date.now());
    if (failure) setError(failure);
    else onSent(await readPendingLink());
  };

  return (
    <>
      <div className="intro">
        <h1 ref={title} tabIndex={-1}>
          {t('auth.magicLinkSent')}
        </h1>
        <p>{t('auth.sentLead')}</p>
      </div>
      <Tag side="back">
        <p className="to">
          {t('auth.sentLabel')}
          <strong>{pending.email}</strong>
        </p>
        <p>{t('auth.spam')}</p>
        {error && <ErrorMessage text={t(error)} />}
        <button className="button button-ink" type="button" aria-disabled={waiting || sending} onClick={resend}>
          {sending ? t('auth.sending') : waiting ? t('auth.resendIn', { seconds }) : t('auth.resend')}
        </button>
        <button className="link" type="button" onClick={onChangeEmail}>
          {t('auth.changeEmail')}
        </button>
      </Tag>
    </>
  );
}
