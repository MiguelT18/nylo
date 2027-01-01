import { useId } from 'react';
import type { Segment } from '../lib/series.ts';

interface Props {
  segments: Segment[];
  since: number;
  now: number;
  /** Resalta el último tramo. */
  hot?: boolean;
  /** Rellena bajo la línea: solo en las gráficas grandes. */
  area?: boolean;
}

const x = (at: number, since: number, now: number) => ((at - since) / (now - since)) * 100;

/** Escala de los precios de la moneda que manda: la del último precio conocido. */
export function priceScale(segments: Segment[]) {
  const prices = segments.flatMap(({ reading }) => (reading.kind === 'price' ? [reading] : []));
  const currency = prices.at(-1)?.currency ?? null;
  const amounts = prices.filter((price) => price.currency === currency).map(({ amount }) => Number(amount));
  const low = Math.min(...amounts);
  const high = Math.max(...amounts);
  return {
    currency,
    low,
    high,
    /** En porcentaje desde arriba; un precio que no cambia va por el centro. */
    y: (amount: string) => (high === low ? 50 : 12 + ((high - Number(amount)) / (high - low)) * 76),
  };
}

/**
 * El precio como línea escalonada; el stock, como barra llena o hueca. Donde no
 * se sabe, se corta. Después de la última revisión sigue punteada.
 */
export function ValueLine({ segments, since, now, hot = false, area = false }: Props) {
  const shade = useId();
  const scale = priceScale(segments);
  const last = segments.at(-1);
  if (!last) return null;
  const at = (time: number) => x(time, since, now);

  /** Altura del tramo; `null` donde no se sabe. */
  const level = ({ reading }: Segment) => {
    if (reading.kind === 'stock') return 50;
    return reading.kind === 'price' && reading.currency === scale.currency ? scale.y(reading.amount) : null;
  };
  const end = level(last);

  return (
    <>
      <svg className="plot" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {area && (
          <>
            <linearGradient id={shade} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">
              <stop className="shade" offset="0" />
              <stop className="shade shade-end" offset="1" />
            </linearGradient>
            {segments.map((segment) => {
              const y = level(segment);
              if (y === null || segment.reading.kind !== 'price') return null;
              const left = at(segment.from);
              return (
                <rect
                  key={segment.from}
                  fill={`url(#${shade})`}
                  shapeRendering="crispEdges"
                  x={left}
                  y={y}
                  width={at(segment.to) - left}
                  height={100 - y}
                />
              );
            })}
          </>
        )}
        {segments.map((segment, index) => {
          const { from, to, reading } = segment;
          const y = level(segment);
          if (y === null) return null;
          if (reading.kind === 'stock') {
            const className = `stock stock-${reading.state}`;
            return <rect key={from} className={className} shapeRendering="crispEdges" x={at(from)} y={34} width={at(to) - at(from)} height={32} />;
          }
          const previous = segments[index - 1];
          const start = (previous && level(previous)) ?? y;
          const className = hot && segment === last ? 'line line-hot' : 'line';
          return <path key={from} className={className} d={`M${at(from)} ${start}${start === y ? '' : `V${y}`}H${at(to)}`} />;
        })}
        {end !== null && at(last.to) < 99 && <path className="stale" d={`M${at(last.to)} ${end}H100`} />}
      </svg>
      {last.reading.kind === 'price' && end !== null && (
        <span className={hot ? 'dot dot-hot' : 'dot'} style={{ left: `${at(last.to)}%`, top: `${end}%` }} />
      )}
    </>
  );
}
