// La lista se construye entera porque el navegador no deja dar estilo a la suya
// (docs/14) ni buscar en ella; los roles ARIA sustituyen a las etiquetas nativas.
/* oxlint-disable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-element-to-interactive-role */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { countryList, dialOf, flagOf, plain, type CountryCode } from '../lib/phone.ts';
import styles from './WaitlistForm.module.css';

export interface CountryTexts {
  country: string;
  search: string;
  noMatch: string;
}

interface Props {
  lang: string;
  texts: CountryTexts;
  value: CountryCode;
  onChange: (value: CountryCode) => void;
}

function Flag({ code }: { code: CountryCode }) {
  return <img className={styles['flag']} src={flagOf(code)} alt="" width="24" height="16" loading="lazy" />;
}

export default function CountrySelect({ lang, texts, value, onChange }: Props) {
  const id = useId();
  const options = useMemo(() => countryList(lang), [lang]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // Por nombre o por prefijo, sin importar tildes.
  const wanted = plain(query.trim());
  const matches = options.filter(
    (option) => plain(option.name).includes(wanted) || `+${option.dial}`.includes(wanted),
  );
  const selected = options.find((option) => option.code === value);

  // La ventana flota por encima de todo: se coloca debajo del botón o, si no cabe, encima.
  useEffect(() => {
    const box = panel.current;
    if (!box) return;
    const place = () => {
      const anchor = button.current?.getBoundingClientRect();
      if (!anchor || !box.matches(':popover-open')) return;
      const below = innerHeight - anchor.bottom;
      const up = below < 260 && anchor.top > below;
      box.style.left = `${Math.max(8, Math.min(anchor.left, document.documentElement.clientWidth - box.offsetWidth - 8))}px`;
      box.style.maxHeight = `${Math.min(352, (up ? anchor.top : below) - 16)}px`;
      box.style.top = up ? 'auto' : `${anchor.bottom + 6}px`;
      box.style.bottom = up ? `${innerHeight - anchor.top + 6}px` : 'auto';
    };
    const toggled = (event: Event) => {
      const opening = (event as ToggleEvent).newState === 'open';
      setOpen(opening);
      setQuery('');
      if (!opening) return;
      setActive(Math.max(0, options.findIndex((option) => option.code === value)));
      place();
    };
    box.addEventListener('toggle', toggled);
    addEventListener('scroll', place, { passive: true });
    addEventListener('resize', place);
    return () => {
      box.removeEventListener('toggle', toggled);
      removeEventListener('scroll', place);
      removeEventListener('resize', place);
    };
  }, [options, value]);

  // El buscador aparece al abrir: el foco se pone cuando ya está dibujado.
  useEffect(() => {
    if (open) search.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    const item = list.current?.children[active] as HTMLElement | undefined;
    if (open && item && list.current) list.current.scrollTop = item.offsetTop - list.current.clientHeight / 2;
  }, [open, active]);

  const choose = (code: CountryCode) => {
    onChange(code);
    panel.current?.hidePopover();
    button.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const moves: Record<string, number> = { ArrowDown: active + 1, ArrowUp: active - 1 };
    if (event.key in moves) {
      event.preventDefault();
      setActive(Math.max(0, Math.min(moves[event.key] ?? 0, matches.length - 1)));
    } else if (event.key === 'Enter') {
      // Elegir país no envía el formulario.
      event.preventDefault();
      const match = matches[active];
      if (match) choose(match.code);
    }
  };

  return (
    <div>
      <span className={styles['label']} id={`${id}-label`}>
        {texts.country}
      </span>
      <button
        ref={button}
        type="button"
        className={styles['combo']}
        popoverTarget={`${id}-panel`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${texts.country}: ${selected?.name ?? value} +${dialOf(value)}`}
      >
        <Flag code={value} />
        {`+${dialOf(value)}`}
      </button>
      <div ref={panel} id={`${id}-panel`} className={styles['panel']} popover="auto" role="dialog" aria-labelledby={`${id}-label`}>
        {open && (
          <>
            <input
              ref={search}
              className={styles['search']}
              type="search"
              role="combobox"
              aria-label={texts.search}
              aria-expanded="true"
              aria-controls={`${id}-list`}
              aria-activedescendant={matches[active] ? `${id}-${matches[active].code}` : undefined}
              autoComplete="off"
              placeholder={texts.search}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
            />
            <ul ref={list} className={styles['list']} role="listbox" id={`${id}-list`} aria-label={texts.country}>
              {matches.map((option, index) => (
                // El teclado lo gestiona el buscador, que mantiene el foco.
                // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
                <li
                  key={option.code}
                  id={`${id}-${option.code}`}
                  role="option"
                  aria-selected={option.code === value}
                  data-active={index === active || undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(option.code)}
                >
                  <Flag code={option.code} />
                  <span>{option.name}</span>
                  <span>{`+${option.dial}`}</span>
                </li>
              ))}
            </ul>
            {matches.length === 0 && <output className={styles['empty']}>{texts.noMatch}</output>}
          </>
        )}
      </div>
    </div>
  );
}
