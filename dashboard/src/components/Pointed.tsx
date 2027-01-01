import type { Locale } from '@nylo/shared';
import { type PointerEvent, useEffect, useRef, useState } from 'react';
import type { Translate } from '../i18n/index.ts';
import { formatDay, formatReading } from '../lib/format.ts';
import type { Segment } from '../lib/series.ts';

/**
 * El momento que señala la persona sobre una línea de tiempo. Con ratón se va al
 * salir; con el dedo se queda hasta tocar fuera, para poder leerlo.
 */
export function usePointed(since: number, now: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [pointed, setPointed] = useState<number | null>(null);
  const shown = pointed !== null;

  useEffect(() => {
    if (!shown) return;
    const close = ({ target }: Event) => {
      if (!ref.current?.contains(target as Node)) setPointed(null);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [shown]);

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setPointed(since + share * (now - since));
  };
  return {
    pointed,
    handlers: {
      ref,
      onPointerMove: point,
      onPointerDown: point,
      onPointerLeave: (event: PointerEvent) => event.pointerType === 'mouse' && setPointed(null),
      // El gesto era para desplazar la página.
      onPointerCancel: () => setPointed(null),
    },
  };
}

interface Props {
  t: Translate;
  language: Locale;
  segments: Segment[];
  since: number;
  now: number;
  pointed: number | null;
}

/** El valor y el día del momento señalado. */
export function Pointed({ t, language, segments, since, now, pointed }: Props) {
  if (pointed === null) return null;
  const found = segments.find(({ from, to }) => from <= pointed && pointed <= to);
  const share = ((pointed - since) / (now - since)) * 100;
  return (
    <>
      <span className="hair" style={{ left: `${share}%` }} />
      <span className="tip" style={{ left: `${share}%`, translate: `${-share}%` }}>
        <strong>{found ? formatReading(t, language, found.reading) : t('reading.none')}</strong>
        {formatDay(pointed, now, language)}
      </span>
    </>
  );
}
