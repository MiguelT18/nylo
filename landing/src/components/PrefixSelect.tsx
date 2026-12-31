// La lista se construye entera porque el navegador no deja dar estilo a la suya
// (docs/14); los roles ARIA sustituyen a las etiquetas nativas.
/* oxlint-disable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-element-to-interactive-role */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { COUNTRIES, dialOf, type CountryCode } from '../lib/countries.ts';
import styles from './WaitlistForm.module.css';

interface Props {
  lang: string;
  label: string;
  value: CountryCode;
  onChange: (value: CountryCode) => void;
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Lista de prefijos propia, según el patrón «combobox» de solo selección de WAI-ARIA. */
export default function PrefixSelect({ lang, label, value, onChange }: Props) {
  const id = useId();
  const names = new Intl.DisplayNames([lang], { type: 'region' });
  const options = COUNTRIES.map(([code, dial]) => ({ code, dial, name: names.of(code) ?? code })).toSorted((a, b) =>
    a.name.localeCompare(b.name, lang),
  );
  const selected = options.findIndex((option) => option.code === value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selected);
  const typed = useRef({ text: '', at: 0 });
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const show = (index = selected) => {
    setActive(index);
    setOpen(true);
  };

  const choose = (index: number) => {
    const option = options[index];
    if (option) onChange(option.code);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    const last = options.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: last,
    };

    if (key in moves) {
      event.preventDefault();
      if (open) setActive(moves[key] ?? 0);
      else show(key === 'Home' || key === 'End' ? moves[key] : selected);
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (open) choose(active);
      else show();
    } else if (key === 'Escape') {
      setOpen(false);
    } else if (key === 'Tab') {
      if (open) choose(active);
    } else if (key.length === 1 && !event.ctrlKey && !event.metaKey) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : '') + plain(key), at: now };
      const match = options.findIndex((option) => plain(option.name).startsWith(typed.current.text));
      if (match >= 0) show(match);
    }
  };

  return (
    <div className={styles['prefix']}>
      <span className={styles['label']} id={`${id}-label`}>
        {label}
      </span>
      <button
        type="button"
        role="combobox"
        className={styles['combo']}
        aria-labelledby={`${id}-label`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      >
        {`${value} +${dialOf(value)}`}
      </button>
      <ul ref={list} className={styles['list']} role="listbox" id={`${id}-list`} aria-labelledby={`${id}-label`} hidden={!open}>
        {options.map((option, index) => (
          // El teclado lo gestiona el combobox, que mantiene el foco.
          // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
          <li
            key={option.code}
            id={`${id}-${index}`}
            role="option"
            aria-selected={index === selected}
            data-active={index === active || undefined}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(index)}
          >
            <span>{option.name}</span>
            <span>{`+${option.dial}`}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
