import type { Locale } from '@nylo/shared';
import { type PointerEvent, useState } from 'react';
import type { Translate } from '../i18n/index.ts';
import { formatDay, formatMoney, formatReading } from '../lib/format.ts';
import type { Segment } from '../lib/series.ts';
import { priceScale, ValueLine } from './ValueLine.tsx';

interface Props {
  t: Translate;
  language: Locale;
  segments: Segment[];
  since: number;
  now: number;
  days: number;
  hot: boolean;
}

export function Chart({ t, language, segments, since, now, days, hot }: Props) {
  const [pointed, setPointed] = useState<number | null>(null);
  const scale = priceScale(segments);
  const last = segments.at(-1);
  const at = (time: number) => ((time - since) / (now - since)) * 100;
  const found = pointed === null ? undefined : segments.findLast(({ from }) => from <= pointed);
  const stocks = new Set(segments.flatMap(({ reading }) => (reading.kind === 'stock' ? [reading.state] : [])));
  const unknown = segments.some(({ reading }) => reading.kind === 'unknown');
  const stale = last !== undefined && at(last.to) < 99;

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setPointed(since + share * (now - since));
  };

  const label = (amount: number) => formatMoney(amount.toFixed(2), scale.currency, language);

  return (
    <figure className="chart" aria-label={t('detail.chartLabel', { days })}>
      <div
        className={stocks.size > 0 ? 'stage stage-stock' : 'stage'}
        onPointerMove={point} onPointerDown={point} onPointerLeave={() => setPointed(null)}>
        {Number.isFinite(scale.high) &&
          [...new Set([scale.high, scale.low])].map((amount) => (
            <span key={amount} className="level" style={{ top: `${scale.y(String(amount))}%` }}>
              {label(amount)}
            </span>
          ))}
        <ValueLine segments={segments} since={since} now={now} hot={hot} />
        {segments
          .filter(({ reading }) => reading.kind === 'unknown')
          .map(({ from, to }) => (
            <span key={from} className="gap" style={{ left: `${at((from + to) / 2)}%` }} aria-hidden="true">
              {'?'}
            </span>
          ))}
        {pointed !== null && found && (
          <>
            <span className="hair" style={{ left: `${at(pointed)}%` }} />
            <span className="tip" style={{ left: `${at(pointed)}%`, translate: `${-at(pointed)}%` }}>
              <strong>{formatReading(t, language, found.reading)}</strong>
              {formatDay(pointed, now, language)}
            </span>
          </>
        )}
      </div>
      <div className="dates">
        <span>{formatDay(since, now, language)}</span>
        <span>{formatDay((since + now) / 2, now, language)}</span>
        <span>{t('detail.today')}</span>
      </div>
      {(stale || unknown || stocks.size > 0) && (
        <ul className="legend">
          {[...stocks].map((state) => (
            <li key={state}>
              <i className={`key-stock key-${state}`} />
              {t(`stock.${state}`)}
            </li>
          ))}
          {stale && (
            <li>
              <i className="key-stale" />
              {t('detail.noSignal')}
            </li>
          )}
          {unknown && (
            <li>
              <i className="key-gap">{'?'}</i>
              {t('detail.unknownGap')}
            </li>
          )}
        </ul>
      )}
    </figure>
  );
}
