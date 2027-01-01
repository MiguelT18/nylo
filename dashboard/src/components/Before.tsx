import type { Locale } from '@nylo/shared';
import type { Translate } from '../i18n/index.ts';
import { formatReading } from '../lib/format.ts';
import { direction, type Summary } from '../lib/series.ts';
import { Icon } from './Icon.tsx';

interface Props extends Pick<Summary, 'before' | 'current'> {
  t: Translate;
  language: Locale;
}

/** El precio anterior, tachado y con la flecha de hacia dónde fue; sin flecha, «antes En stock». */
export function Before({ t, language, before, current }: Props) {
  if (!before) return null;
  const way = direction(before, current);
  const value = formatReading(t, language, before);
  if (!way) return <span className="before">{t('reading.before', { value })}</span>;
  return (
    <span className="before">
      <Icon name={way} />
      <span className="visually-hidden">{`${t(`reading.${way}`)}, ${t('reading.before', { value })}`}</span>
      <s aria-hidden="true">{value}</s>
    </span>
  );
}
