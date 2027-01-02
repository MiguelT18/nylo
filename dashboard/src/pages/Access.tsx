import { type ReactNode, type SyntheticEvent, useEffect, useRef, useState } from 'react';
import { checkEmail, type PendingLink, secondsToResend } from '@nylo/session';
import google from '../assets/google.svg';
import { Icon } from '../components/Icon.tsx';
import { PageTitle } from '../components/PageTitle.tsx';
import type { Key, Translate } from '../i18n/index.ts';

/** Por qué se pide entrar, si no es la primera vez. */
export type Reason = 'expired' | 'badLink' | 'googleFailed';

interface Props {
  t: Translate;
  reason: Reason | null;
  /** El enlace que ya se envió y se está esperando. */
  pending: PendingLink | null;
  /** El correo con el que se intentó antes. */
  email?: string;
  /** Envía el enlace. Devuelve la clave del error, si lo hay. */
  send: (email: string) => Promise<Key | null>;
  /** `null` si Google no está activado. */
  enterWithGoogle: (() => Promise<Key | null>) | null;
  onChangeEmail: () => void;
}

const HEADS: Record<Reason | 'start' | 'startAny' | 'sent', [Key, Key]> = {
  start: ['auth.title', 'auth.noPassword'],
  startAny: ['auth.titleAny', 'auth.noPasswordAny'],
  sent: ['auth.magicLinkSent', 'auth.sentLead'],
  expired: ['auth.expiredTitle', 'auth.expiredHelp'],
  badLink: ['auth.linkInvalid', 'auth.linkInvalidHelp'],
  googleFailed: ['auth.googleFailed', 'auth.googleFailedHelp'],
};

/** La entrada es una etiqueta colgada: al enviar el enlace se da la vuelta y enseña a quién se envió. */
export function Access({ t, reason, pending, email = '', send, enterWithGoogle, onChangeEmail }: Props) {
  const [last, setLast] = useState(pending?.email ?? email);
  const head = pending ? 'sent' : (reason ?? (enterWithGoogle ? 'startAny' : 'start'));
  // Al abrir la página, el foco se queda como está; si cambia sola, va al título nuevo.
  const [first] = useState(head);
  const [back, setBack] = useState(false);
  const [title, lead] = HEADS[head];
  return (
    <div className="access">
      <div className="intro">
        <PageTitle key={head} app={t('app.name')} text={t(title)} focus={head !== first && !back} />
        <p>{t(lead)}</p>
      </div>
      {pending ? (
        <Sent
          key="sent"
          t={t}
          pending={pending}
          send={send}
          onChangeEmail={() => {
            setLast(pending.email);
            setBack(true);
            onChangeEmail();
          }}
        />
      ) : (
        <SignIn
          key="form"
          t={t}
          initialEmail={last}
          focus={back}
          enterWithGoogle={enterWithGoogle}
          send={(to) => {
            setBack(false);
            return send(to);
          }}
        />
      )}
    </div>
  );
}

/** El papel va en una capa aparte para que su recorte no se coma el foco de los campos. */
const Tag = ({ side, children }: { side: 'front' | 'back'; children: ReactNode }) => (
  <div className={`gate gate-${side}`}>
    <span className="sheet sheet-behind" aria-hidden="true" />
    <div className="turn">
      <span className="sheet" aria-hidden="true" />
      {children}
    </div>
  </div>
);

const Problem = ({ id, text }: { id?: string; text: string | null }) => (
  <p id={id} className="gate-error" role="alert">
    {text && (
      <>
        <Icon name="error" />
        {text}
      </>
    )}
  </p>
);

interface SignInProps extends Pick<Props, 't' | 'send' | 'enterWithGoogle'> {
  initialEmail: string;
  focus: boolean;
}

function SignIn({ t, initialEmail, focus, send, enterWithGoogle }: SignInProps) {
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState<Key | null>(null);
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focus) input.current?.focus();
  }, [focus]);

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
    setError(await send(checked.email));
    setSending(false);
  };

  return (
    <Tag side="front">
      <form noValidate onSubmit={submit}>
        {enterWithGoogle && (
          <>
            <button
              className="button button-google"
              type="button"
              onClick={async () => {
                setError(null);
                setError(await enterWithGoogle());
              }}
            >
              <img src={google} alt="" width={22} height={22} />
              {t('auth.signInGoogle')}
            </button>
            <p className="or">{t('auth.orEmail')}</p>
          </>
        )}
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
          aria-invalid={error !== null && error !== 'auth.googleFailed'}
          aria-describedby={error ? 'email-error' : undefined}
          onChange={({ target }) => {
            setEmail(target.value);
            setError(null);
          }}
        />
        <Problem id="email-error" text={error && t(error)} />
        <button className="button button-ink" type="submit" aria-disabled={sending}>
          {t(sending ? 'auth.sending' : 'auth.magicLink')}
        </button>
      </form>
    </Tag>
  );
}

interface SentProps extends Pick<Props, 't' | 'send' | 'onChangeEmail'> {
  pending: PendingLink;
}

function Sent({ t, pending, send, onChangeEmail }: SentProps) {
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
    setError(await send(pending.email));
    setSending(false);
    setNow(Date.now());
  };

  return (
    <Tag side="back">
      <p className="to">
        {t('auth.sentLabel')}
        <strong>{pending.email}</strong>
      </p>
      <p>{t('auth.spam')}</p>
      <Problem text={error && t(error)} />
      <button className="button button-ink" type="button" aria-disabled={waiting || sending} onClick={resend}>
        {sending ? t('auth.sending') : waiting ? t('auth.resendIn', { seconds }) : t('auth.resend')}
      </button>
      <button className="change" type="button" onClick={onChangeEmail}>
        {t('auth.changeEmail')}
      </button>
    </Tag>
  );
}
