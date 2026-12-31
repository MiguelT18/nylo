import { useAnimate } from 'motion/react-mini';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { dialOf, guessCountry, type CountryCode } from '../lib/countries.ts';
import { addWaitlistPhone, joinWaitlist, normalizeEmail, toE164 } from '../lib/waitlist.ts';
import PrefixSelect from './PrefixSelect.tsx';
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
  unavailable: string;
  successTitle: string;
  successBody: string;
  phoneTitle: string;
  phoneOptional: string;
  prefix: string;
  number: string;
  consent: string;
  phoneSubmit: string;
  skip: string;
  phoneInvalid: string;
  consentRequired: string;
  saved: string;
  skipped: string;
}

interface Props {
  lang: 'es' | 'en';
  texts: FormTexts;
  privacyHref: string;
}

const url = import.meta.env.PUBLIC_SUPABASE_URL;
const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;
const backend = url && key ? { url, key } : null;

type Problem = 'emailRequired' | 'emailInvalid' | 'failed' | 'unavailable' | '';

function checkEmail(value: string): Problem {
  if (normalizeEmail(value)) return '';
  return value.trim() ? 'emailInvalid' : 'emailRequired';
}

function ErrorMessage({ id, text }: { id: string; text: string }) {
  return (
    <p className={styles['error']} id={id}>
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
        <path d="M10 2 19 18H1Z M10 8v4 M10 15v.5" />
      </svg>
      {text}
    </p>
  );
}

export default function WaitlistForm({ lang, texts, privacyHref }: Props) {
  const [step, setStep] = useState<'email' | 'phone' | 'saved' | 'skipped'>('email');
  const [sending, setSending] = useState(false);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<Problem>('');
  const [country, setCountry] = useState<CountryCode>(() =>
    // La lista solo se muestra en el navegador, así que no hay desajuste al hidratar.
    guessCountry(globalThis.navigator?.languages ?? [], lang === 'es' ? 'ES' : 'US'),
  );
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [phoneError, setPhoneError] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const [formError, setFormError] = useState<Problem>('');
  const token = useRef('');
  const emailInput = useRef<HTMLInputElement>(null);
  const phoneInput = useRef<HTMLInputElement>(null);
  const consentInput = useRef<HTMLInputElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [scope, animate] = useAnimate<HTMLDivElement>();

  // Al cambiar de paso, el foco va al nuevo título y el bloque entra.
  useEffect(() => {
    if (step === 'email') return;
    title.current?.focus();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      animate(scope.current, { transform: ['translateY(1rem)', 'none'], opacity: [0, 1] }, { duration: 0.45 });
    }
  }, [step, animate, scope]);

  const send = async (request: () => Promise<void>, next: typeof step) => {
    setSending(true);
    setFormError('');
    try {
      await request();
      setStep(next);
    } catch {
      setFormError('failed');
    } finally {
      setSending(false);
    }
  };

  const submitEmail = (event: SyntheticEvent) => {
    event.preventDefault();
    if (sending) return;
    const error = checkEmail(email);
    setEmailError(error);
    const address = normalizeEmail(email);
    if (!address) return emailInput.current?.focus();
    if (!backend) return setFormError('unavailable');
    token.current = crypto.randomUUID();
    return void send(() => joinWaitlist(backend, address, lang, token.current), 'phone');
  };

  const submitPhone = (event: SyntheticEvent) => {
    event.preventDefault();
    if (sending || !backend) return;
    const number = toE164(dialOf(country), phone);
    setPhoneError(!number);
    setConsentError(!consent);
    if (!number) return phoneInput.current?.focus();
    if (!consent) return consentInput.current?.focus();
    return void send(() => addWaitlistPhone(backend, token.current, number), 'saved');
  };

  const status = formError && <ErrorMessage id="form-error" text={texts[formError]} />;

  if (step === 'email') {
    return (
      <form className={styles['form']} method="post" noValidate onSubmit={submitEmail} aria-busy={sending}>
        <label className={styles['hidden']} htmlFor="email">
          {texts.email}
        </label>
        <div className={styles['row']}>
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
            onBlur={() => email && setEmailError(checkEmail(email))}
          />
          <button className={styles['button']} type="submit" aria-disabled={sending}>
            {sending ? texts.sending : texts.submit}
          </button>
        </div>
        <div aria-live="polite">
          {emailError && <ErrorMessage id="email-error" text={texts[emailError]} />}
          {status}
        </div>
        <p className={styles['note']}>
          {`${texts.noSpam} `}
          <a href={privacyHref}>{texts.privacy}</a>
        </p>
      </form>
    );
  }

  return (
    <div className={styles['done']} ref={scope}>
      <h2 className={styles['title']} ref={title} tabIndex={-1}>
        <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
          <path d="m4 12.500 5 5L20 6.500" />
        </svg>
        {texts.successTitle}
      </h2>
      <p>{texts.successBody}</p>
      {step === 'phone' ? (
        <form className={styles['form']} method="post" noValidate onSubmit={submitPhone} aria-busy={sending}>
          <fieldset>
            <legend>{texts.phoneTitle}</legend>
            <p className={styles['note']}>{texts.phoneOptional}</p>
            <div className={styles['phone']}>
              <PrefixSelect lang={lang} label={texts.prefix} value={country} onChange={setCountry} />
              <div>
                <label className={styles['label']} htmlFor="phone">
                  {texts.number}
                </label>
                <input
                  ref={phoneInput}
                  className={styles['input']}
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel-national"
                  enterKeyHint="send"
                  value={phone}
                  aria-invalid={phoneError}
                  aria-describedby={phoneError ? 'phone-error' : undefined}
                  onChange={(event) => {
                    setPhone(event.target.value);
                    setPhoneError(false);
                  }}
                />
              </div>
            </div>
            <label className={styles['consent']}>
              <input
                ref={consentInput}
                type="checkbox"
                name="consent"
                checked={consent}
                aria-invalid={consentError}
                aria-describedby={consentError ? 'consent-error' : undefined}
                onChange={(event) => {
                  setConsent(event.target.checked);
                  setConsentError(false);
                }}
              />
              <span>{texts.consent}</span>
            </label>
          </fieldset>
          <div aria-live="polite">
            {phoneError && <ErrorMessage id="phone-error" text={texts.phoneInvalid} />}
            {consentError && <ErrorMessage id="consent-error" text={texts.consentRequired} />}
            {status}
          </div>
          <div className={styles['actions']}>
            <button className={styles['button']} type="submit" aria-disabled={sending}>
              {sending ? texts.sending : texts.phoneSubmit}
            </button>
            <button className={styles['secondary']} type="button" onClick={() => setStep('skipped')}>
              {texts.skip}
            </button>
          </div>
        </form>
      ) : (
        <output>{step === 'saved' ? texts.saved : texts.skipped}</output>
      )}
    </div>
  );
}
