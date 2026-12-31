import type { Locale } from '@nylo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useRef, useState, type SyntheticEvent } from 'react';
import type { Key, Translate } from '../../i18n/index.ts';
import { checkEmail, readPendingLink, sendMagicLink, type PendingLink } from '../../lib/auth.ts';
import { ErrorMessage } from './ErrorMessage.tsx';

interface Props {
  t: Translate;
  language: Locale;
  client: SupabaseClient;
  expired: boolean;
  initialEmail: string;
  onSent: (pending: PendingLink | null) => void;
}

export function SignIn({ t, language, client, expired, initialEmail, onSent }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState<Key | null>(null);
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (sending) return;
    const checked = checkEmail(email);
    if ('error' in checked) {
      setError(checked.error);
      input.current?.focus();
      return;
    }
    setError(null);
    setSending(true);
    const failure = await sendMagicLink(client, checked.email, language).catch((): Key => 'common.error');
    setSending(false);
    if (failure) setError(failure);
    else onSent(await readPendingLink());
  };

  return (
    <form className="tag tag-coral" noValidate onSubmit={submit}>
      <h1>{t('auth.title')}</h1>
      {expired ? <ErrorMessage text={t('errors.UNAUTHORIZED')} /> : <p>{t('auth.noPassword')}</p>}
      <div className="field">
        <label htmlFor="email">{t('auth.emailLabel')}</label>
        <input
          ref={input}
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="send"
          value={email}
          aria-invalid={error !== null}
          aria-describedby={error ? 'email-error' : undefined}
          onChange={(event) => {
            setEmail(event.target.value);
            setError(null);
          }}
        />
        {error && <ErrorMessage id="email-error" text={t(error)} />}
      </div>
      <button className="button" type="submit" aria-disabled={sending}>
        {t(sending ? 'auth.sending' : 'auth.magicLink')}
      </button>
    </form>
  );
}
