import type { Locale } from '@nylo/shared';
import type { Translate } from '../i18n/index.ts';
import { formatDay, formatMoney } from '../lib/format.ts';
import type { Segment } from '../lib/series.ts';
import { Pointed, usePointed } from './Pointed.tsx';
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
  const { pointed, handlers } = usePointed(since, now);
  const scale = priceScale(segments);
  const last = segments.at(-1);
  const at = (time: number) => ((time - since) / (now - since)) * 100;
  const stocks = new Set(segments.flatMap(({ reading }) => (reading.kind === 'stock' ? [reading.state] : [])));
  const unknown = segments.some(({ reading }) => reading.kind === 'unknown');
  const stale = last !== undefined && at(last.to) < 99;

  const label = (amount: number) => formatMoney(amount.toFixed(2), scale.currency, language);

  return (
    <figure className="chart" aria-label={t('detail.chartLabel', { days })}>
      <div className={stocks.size > 0 ? 'stage stage-stock' : 'stage'} {...handlers}>
        {Number.isFinite(scale.high) &&
          [...new Set([scale.high, scale.low])].map((amount) => (
            <span key={amount} className="level" style={{ top: `${scale.y(String(amount))}%` }}>
              {label(amount)}
            </span>
          ))}
        <ValueLine segments={segments} since={since} now={now} hot={hot} area />
        {segments
          .filter(({ reading }) => reading.kind === 'unknown')
          .map(({ from, to }) => (
            <span key={from} className="gap" style={{ left: `${at((from + to) / 2)}%` }} aria-hidden="true">
              {'?'}
            </span>
          ))}
        <Pointed t={t} language={language} segments={segments} since={since} now={now} pointed={pointed} />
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
