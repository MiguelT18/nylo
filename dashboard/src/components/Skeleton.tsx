/* La forma de lo que está por llegar (DEC-041), con las mismas cajas que el contenido. */

const times = (count: number) => Array.from({ length: count }, (_, index) => index);

export function ListSkeleton() {
  return (
    <div className="overview" aria-hidden="true">
      <div className="intro">
        <span className="bone bone-title" />
        <span className="bone bone-lead" />
      </div>
      <div className="changed">
        <span className="bone bone-text bone-h2" />
        <ul>
          {times(3).map((card) => (
            <li key={card}>
              <div className="news">
                <div className="stage-photo">
                  <span className="bone photo" />
                </div>
                <div>
                  <span className="bone bone-name" />
                  <span className="bone bone-text" />
                  <span className="bone spark bone-chart" />
                  <span className="bone bone-status" />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="ticket rest">
        <span className="bone bone-text bone-h2" />
        <ul>
          {times(4).map((row) => (
            <li key={row}>
              <span className="bone photo" />
              <span className="bone bone-name" />
              <span className="bone bone-value" />
              <span className="bone bone-status" />
              <span className="bone bone-spark" />
              <span className="bone bone-before" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function ProductsSkeleton() {
  return (
    <div className="overview products" aria-hidden="true">
      <div className="intro intro-split">
        <div>
          <span className="bone bone-title" />
          <span className="bone bone-lead" />
        </div>
        <span className="bone bone-usage" />
      </div>
      <span className="bone bone-every" />
      <div className="ticket group">
        <span className="bone bone-text bone-h2" />
        <ul>
          {times(6).map((row) => (
            <li key={row}>
              <span className="bone photo" />
              <span className="bone bone-name" />
              <span className="bone bone-value" />
              <span className="bone bone-status" />
              <span className="bone more" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function AccountSkeleton() {
  return (
    <div className="overview settings" aria-hidden="true">
      <div className="intro">
        <span className="bone bone-title" />
        <span className="bone bone-text" />
      </div>
      {['ticket', 'panel'].map((box) => (
        <div key={box} className={box}>
          <span className="bone bone-text bone-h2" />
          {times(box === 'ticket' ? 5 : 2).map((row) => (
            <div key={row} className="bone-row">
              <span className="bone bone-text" />
              <span className="bone bone-text" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="overview detail" aria-hidden="true">
      <div className="product">
        <div>
          <span className="bone bone-text bone-link" />
          <div className="named">
            <span className="swap">
              <span className="bone photo" />
            </span>
            <span className="bone bone-title" />
          </div>
          <span className="bone bone-text" />
          <span className="bone bone-edit actions" />
        </div>
        <div className="hang">
          <span className="bone bone-tag" />
        </div>
      </div>
      <div className="panel">
        <span className="bone bone-text" />
        <span className="bone stage" />
      </div>
      <div className="ticket">
        <div className="heading">
          <span className="bone bone-text" />
        </div>
        <HistorySkeleton />
      </div>
    </div>
  );
}

export const HistorySkeleton = () => (
  <div aria-hidden="true">
    {times(4).map((row) => (
      <div key={row} className="bone-row">
        <span className="bone bone-text" />
        <span className="bone bone-text" />
      </div>
    ))}
  </div>
);
