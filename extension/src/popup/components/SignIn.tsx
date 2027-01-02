import type { Locale } from '@nylo/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useRef, useState, type SyntheticEvent } from 'react';
import type { Key, Translate } from '../../i18n/index.ts';
import { checkEmail, readPendingLink, sendMagicLink, startGoogle, type PendingLink } from '../../lib/auth.ts';
import { openPage } from '../../lib/page.ts';
import { canUseGoogle } from '../../lib/supabase.ts';
import google from '../../assets/logos/google.svg';
import { ErrorMessage } from './ErrorMessage.tsx';
import { Tag } from './Tag.tsx';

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

  const enterWithGoogle = async () => {
    if (sending) return;
    setError(null);
    setSending(true);
    try {
      const url = (await canUseGoogle()) ? await startGoogle(client, language) : null;
      if (url) openPage(url);
      else setError('auth.googleOff');
    } catch {
      setError('auth.googleFailed');
    }
    setSending(false);
  };

  return (
    <>
      <div className="intro">
        <h1>{t('auth.titleAny')}</h1>
        {expired ? <ErrorMessage text={t('errors.UNAUTHORIZED')} /> : <p>{t('auth.noPasswordAny')}</p>}
      </div>
      <Tag side="front">
        <form noValidate onSubmit={submit}>
          <button className="button button-google" type="button" aria-disabled={sending} onClick={enterWithGoogle}>
            <img src={google} alt="" width={20} height={20} />
            {t('auth.signInGoogle')}
          </button>
          <p className="or">{t('auth.orEmail')}</p>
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
            aria-invalid={error !== null && !error.startsWith('auth.google')}
            aria-describedby={error ? 'email-error' : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
              setError(null);
            }}
          />
          {error && <ErrorMessage id="email-error" text={t(error)} />}
          <button className="button button-ink" type="submit" aria-disabled={sending}>
            {t(sending ? 'auth.sending' : 'auth.magicLink')}
          </button>
        </form>
      </Tag>
    </>
  );
}
