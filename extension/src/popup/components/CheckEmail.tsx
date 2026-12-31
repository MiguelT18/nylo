import type { Locale } from '@nylo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import type { Key, Translate } from '../../i18n/index.ts';
import { readPendingLink, secondsToResend, sendMagicLink, type PendingLink } from '../../lib/auth.ts';
import { ErrorMessage } from './ErrorMessage.tsx';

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

  const [before, after] = t('auth.sentTo').split('{email}');

  return (
    <section className="tag tag-paper">
      <div className="message" aria-live="polite">
        <h1>{t('auth.magicLinkSent')}</h1>
        <p>
          {before}
          <strong className="address">{pending.email}</strong>
          {after}
        </p>
      </div>
      {error && <ErrorMessage text={t(error)} />}
      <button className="button" type="button" aria-disabled={waiting || sending} onClick={resend}>
        {sending ? t('auth.sending') : waiting ? t('auth.resendIn', { seconds }) : t('auth.resend')}
      </button>
      <button className="link" type="button" onClick={onChangeEmail}>
        {t('auth.changeEmail')}
      </button>
    </section>
  );
}
