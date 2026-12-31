import { useLayoutEffect, useRef, type RefObject } from 'react';
import { formatPhone, fromInternational, type CountryCode } from '../lib/phone.ts';
import CountrySelect, { type CountryTexts } from './CountrySelect.tsx';
import ErrorMessage from './ErrorMessage.tsx';
import styles from './WaitlistForm.module.css';

interface Props {
  lang: string;
  texts: CountryTexts & { number: string };
  country: CountryCode;
  value: string;
  error: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onCountry: (country: CountryCode) => void;
  onValue: (value: string) => void;
}

const digitsIn = (text: string) => text.replace(/\D/g, '').length;

export default function PhoneFields({ lang, texts, country, value, error, inputRef, onCountry, onValue }: Props) {
  // Cifras que quedan antes del cursor: al reformatear, vuelve a su sitio.
  const caret = useRef<number | null>(null);

  useLayoutEffect(() => {
    let left = caret.current;
    caret.current = null;
    if (left === null || !inputRef.current) return;
    let at = 0;
    for (; at < value.length && left > 0; at += 1) if (/\d/.test(value[at] ?? '')) left -= 1;
    inputRef.current.setSelectionRange(at, at);
  }, [value, inputRef]);

  const type = (raw: string, position: number) => {
    const pasted = fromInternational(raw);
    if (pasted) {
      onCountry(pasted.country);
      return onValue(formatPhone(pasted.country, pasted.national));
    }
    let digits = raw.replace(/\D/g, '');
    let before = digitsIn(raw.slice(0, position));
    // Borrar un paréntesis o un guion borra la cifra anterior; si no, reaparecería.
    if (raw.length < value.length && digits === value.replace(/\D/g, '') && before > 0) {
      digits = digits.slice(0, before - 1) + digits.slice(before);
      before -= 1;
    }
    caret.current = position < raw.length ? before : null;
    return onValue(formatPhone(country, digits));
  };

  return (
    <>
      <div className={styles['phone']}>
        <CountrySelect
          lang={lang}
          texts={texts}
          value={country}
          onChange={(next) => {
            onCountry(next);
            onValue(formatPhone(next, value));
          }}
        />
        <div>
          <label className={styles['label']} htmlFor="phone">
            {texts.number}
          </label>
          <input
            ref={inputRef}
            className={styles['input']}
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            enterKeyHint="send"
            value={value}
            aria-invalid={error !== ''}
            aria-describedby={error ? 'phone-error' : undefined}
            onChange={(event) => type(event.target.value, event.target.selectionStart ?? event.target.value.length)}
          />
        </div>
      </div>
      {/* Bajo los dos campos, a la izquierda del bloque. */}
      <div aria-live="polite">{error && <ErrorMessage id="phone-error" text={error} />}</div>
    </>
  );
}
