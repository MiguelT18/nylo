import { useAnimate } from 'motion/react-mini';
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from 'react';
import type { CountryCode } from '../lib/phone.ts';
import { addWaitlistPhone, joinWaitlist, normalizeEmail, TooManyError } from '../lib/waitlist.ts';
import ErrorMessage from './ErrorMessage.tsx';
import styles from './WaitlistForm.module.css';

export interface FormTexts {
  email: string;
  emailPlaceholder: string;
  submit: string;
  sending: string;
  noSpam: string;
  privacy: string;
  emailRequired: string;
  emailInvalid: string;
  failed: string;
  tooMany: string;
  unavailable: string;
  successTitle: string;
  successBody: string;
  whatsapp: string;
  whatsappNote: string;
  country: string;
  search: string;
  noMatch: string;
  number: string;
  phoneInvalid: string;
  alsoPhone: string;
  loading: string;
}

interface Props {
  lang: 'es' | 'en';
  texts: FormTexts;
  privacyHref: string;
}

const url = import.meta.env.PUBLIC_SUPABASE_URL;
const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
const backend = url && key ? { url, key } : null;

type Problem = 'emailRequired' | 'emailInvalid' | 'failed' | 'tooMany' | 'unavailable' | '';

function checkEmail(value: string): Problem {
  if (normalizeEmail(value)) return '';
  return value.trim() ? 'emailInvalid' : 'emailRequired';
}

// La librería de teléfonos solo se descarga si se pide el aviso por WhatsApp.
const PhoneFields = lazy(() => import('./PhoneFields.tsx'));
const phoneLibrary = () => import('../lib/phone.ts');

// Se adelanta la descarga al acercarse a la casilla: al marcarla, ya está.
function warmUp() {
  void import('./PhoneFields.tsx');
}

function Loading({ text }: { text: string }) {
  return (
    <output className={styles['loading']}>
      <span aria-hidden="true" />
      {text}
    </output>
  );
}

export default function WaitlistForm({ lang, texts, privacyHref }: Props) {
  const [done, setDone] = useState<'' | 'email' | 'both'>('');
  const [sending, setSending] = useState(false);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<Problem>('');
  const [whatsapp, setWhatsapp] = useState(false);
  // Se queda montado al desmarcar para que se recoja con su animación.
  const [asked, setAsked] = useState(false);
  const [country, setCountry] = useState<CountryCode>();
  const [height, setHeight] = useState(0);
  const fields = useRef<HTMLDivElement>(null);
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState(false);
  const [formError, setFormError] = useState<Problem>('');
  const emailInput = useRef<HTMLInputElement>(null);
  const phoneInput = useRef<HTMLInputElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [scope, animate] = useAnimate<HTMLDivElement>();

  // Al terminar, el foco va al nuevo título y el bloque entra.
  useEffect(() => {
    if (!done) return;
    title.current?.focus();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      animate(scope.current, { transform: ['translateY(1rem)', 'none'], opacity: [0, 1] }, { duration: 0.45 });
    }
  }, [done, animate, scope]);

  // El alto del bloque del teléfono, que llega después de cargar la librería.
  useEffect(() => {
    if (!fields.current) return;
    const watcher = new ResizeObserver(([entry]) => setHeight(entry?.borderBoxSize[0]?.blockSize ?? 0));
    watcher.observe(fields.current);
    return () => watcher.disconnect();
  }, []);

  const toggleWhatsapp = async (checked: boolean) => {
    setWhatsapp(checked);
    setPhoneError(false);
    if (!checked) return;
    setAsked(true);
    const { guessCountry } = await phoneLibrary();
    setCountry((current) => current ?? guessCountry(navigator.languages, lang === 'es' ? 'ES' : 'US'));
  };

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (sending) return;
    setEmailError(checkEmail(email));
    setFormError('');
    const address = normalizeEmail(email);
    let number: string | null = null;
    // Si el campo del teléfono aún está cargando, se espera a que llegue.
    if (whatsapp && !country) return;
    if (whatsapp && country) number = (await phoneLibrary()).toE164(country, phone);
    setPhoneError(whatsapp && !number);
    if (!address) return emailInput.current?.focus();
    if (whatsapp && !number) return phoneInput.current?.focus();
    if (!backend) return setFormError('unavailable');

    setSending(true);
    try {
      const token = crypto.randomUUID();
      // Un mínimo de tiempo, para que se llegue a leer que se está registrando.
      const seen = new Promise((resolve) => setTimeout(resolve, 700));
      await joinWaitlist(backend, address, lang, token);
      // La casilla marcada es el permiso para escribirle por WhatsApp.
      if (number) await addWaitlistPhone(backend, token, number);
      await seen;
      setDone(number ? 'both' : 'email');
    } catch (error) {
      setFormError(error instanceof TooManyError ? 'tooMany' : 'failed');
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <div className={styles['done']} ref={scope}>
        <h2 className={styles['title']} ref={title} tabIndex={-1}>
          <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
            <path d="m4 12.500 5 5L20 6.500" />
          </svg>
          {texts.successTitle}
        </h2>
        <p>{texts.successBody}</p>
        {done === 'both' && <p>{texts.alsoPhone}</p>}
      </div>
    );
  }

  return (
    <form className={styles['form']} method="post" noValidate onSubmit={submit} aria-busy={sending}>
      <label className={styles['hidden']} htmlFor="email">
        {texts.email}
      </label>
      <div className={styles['field']}>
        <input
          ref={emailInput}
          className={styles['input']}
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="send"
          required
          placeholder={texts.emailPlaceholder}
          value={email}
          aria-invalid={emailError !== ''}
          aria-describedby={emailError ? 'email-error' : undefined}
          onChange={(event) => {
            setEmail(event.target.value);
            if (emailError && !checkEmail(event.target.value)) setEmailError('');
          }}
        />
        <div aria-live="polite">{emailError && <ErrorMessage id="email-error" text={texts[emailError]} />}</div>
      </div>

      <div className={styles['whatsapp']}>
        <label className={styles['check']} onPointerEnter={warmUp}>
          <input
            type="checkbox"
            name="whatsapp"
            checked={whatsapp}
            aria-controls="whatsapp-fields"
            onFocus={warmUp}
            onChange={(event) => void toggleWhatsapp(event.target.checked)}
          />
          <span>{texts.whatsapp}</span>
        </label>
        <div
          className={styles['reveal']}
          id="whatsapp-fields"
          data-open={whatsapp && height > 0 ? true : undefined}
          inert={!whatsapp}
          style={{ '--h': `${height}px` } as CSSProperties}
        >
          <div ref={fields}>
            {asked && !country && <Loading text={texts.loading} />}
            {asked && country && (
              <Suspense fallback={<Loading text={texts.loading} />}>
                <PhoneFields
                  lang={lang}
                  texts={texts}
                  country={country}
                  value={phone}
                  error={phoneError ? texts.phoneInvalid : ''}
                  inputRef={phoneInput}
                  onCountry={setCountry}
                  onValue={(value) => {
                    setPhone(value);
                    setPhoneError(false);
                  }}
                />
                <p className={styles['hint']}>{texts.whatsappNote}</p>
              </Suspense>
            )}
          </div>
        </div>
      </div>

      <button className={styles['button']} type="submit" aria-disabled={sending}>
        {sending && <span className={styles['spinner']} aria-hidden="true" />}
        {sending ? texts.sending : texts.submit}
      </button>
      <div aria-live="polite">{formError && <ErrorMessage id="form-error" text={texts[formError]} />}</div>
      <p className={styles['note']}>
        {`${texts.noSpam} `}
        <a href={privacyHref}>{texts.privacy}</a>
      </p>
    </form>
  );
}
