import type { Locale } from '@nylo/shared';
import type { Translate } from '../i18n/index.ts';
import { formatMove, formatReading } from '../lib/format.ts';
import { direction, type Summary } from '../lib/series.ts';
import { Icon } from './Icon.tsx';

interface Props extends Pick<Summary, 'before' | 'current'> {
  t: Translate;
  language: Locale;
}

/** «antes 114,00 €», con la flecha de hacia dónde fue si es un precio. */
export function Before({ t, language, before, current }: Props) {
  if (!before) return null;
  const way = direction(before, current);
  const value = formatReading(t, language, before);
  return (
    <span className="before">
      {way && (
        <>
          <Icon name={way} />
          <span className="visually-hidden">{`${t(`reading.${way}`)}, `}</span>
        </>
      )}
      {t('reading.before', { value })}
    </span>
  );
}

/** El cambio en palabras: «Bajó un 21 % ayer» y lo que valía antes. */
export function Move({ t, language, before, current, when }: Props & { when: string }) {
  if (!before) return null;
  const way = direction(before, current);
  const percent =
    way && before.kind === 'price' && current.kind === 'price'
      ? formatMove(before.amount, current.amount, language)
      : null;
  return (
    <p className="move">
      <strong>
        {way ? (
          <>
            <Icon name={way} />
            {`${percent ? t(`reading.${way}By`, { percent }) : t(`reading.${way}`)} ${when}`}
          </>
        ) : (
          t('list.changedAt', { when })
        )}
      </strong>
      {/* En un precio, el de antes ya va tachado en la etiqueta. */}
      {before.kind !== 'price' && <span>{t('reading.before', { value: formatReading(t, language, before) })}</span>}
    </p>
  );
}
