import type { Locale, Reading } from '@nylo/shared';
import type { Translate } from '../i18n/index.ts';
import { formatReading } from '../lib/format.ts';

interface Props {
  t: Translate;
  language: Locale;
  current: Reading;
  before?: Reading | null;
  /** Acaba de cambiar: va en coral. */
  hot?: boolean;
  /** El producto: la etiqueta viaja con él de una página a otra. */
  id: string;
}

// Anchos de las barras del código: solo dibujo.
const BARS = [4, 2, 2, 4, 2, 2, 4, 2, 2, 4, 2, 2, 4, 2];
/** La letra más grande con la que el texto cabe en la etiqueta. */
const fit = (text: string, max: number) => Math.min(max, 200 / text.length);

/** La etiqueta de precio de la landing, colgada de su hilo y con el valor de verdad. */
export function PriceTag({ t, language, current, before = null, hot = false, id }: Props) {
  const value = formatReading(t, language, current);
  const old = before?.kind === 'price' ? formatReading(t, language, before) : null;
  return (
    <div className={hot ? 'hang hang-hot' : 'hang'}>
      <svg viewBox="-68 -2 136 194" aria-hidden="true" data-travels={`price-${id}`}>
        <path d="M-66 30 0 0 66 30V176q0 14-14 14H-52q-14 0-14-14Z" />
        <circle cy="28" r="8" />
        {old && (
          <text className="old" y="82" fontSize={fit(old, 22)}>
            {old}
          </text>
        )}
        <text y={old ? 120 : 106} fontSize={fit(value, 32)}>
          {value}
        </text>
        {BARS.map((width, index) => (
          // oxlint-disable-next-line react/no-array-index-key -- un dibujo fijo, que no se reordena
          <rect key={index} x={-42 + index * 6} y="146" width={width} height="22" />
        ))}
      </svg>
      <p className="visually-hidden">
        {value}
        {old && `, ${t('reading.before', { value: old })}`}
      </p>
    </div>
  );
}
