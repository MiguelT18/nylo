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
              <span className="bone bone-card" />
            </li>
          ))}
        </ul>
      </div>
      <div className="ticket rest">
        <span className="bone bone-text bone-h2" />
        <ul>
          {times(4).map((row) => (
            <li key={row}>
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
    <div className="ticket products" aria-hidden="true">
      <span className="bone bone-title" />
      <span className="bone bone-text" />
      <ul>
        {times(6).map((row) => (
          <li key={row}>
            <span className="bone bone-name" />
            <span className="bone bone-value" />
            <span className="bone bone-status" />
            <span className="bone bone-edit actions" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="ticket" aria-hidden="true">
      <span className="bone bone-text bone-link" />
      <div className="product">
        <div>
          <span className="bone bone-title" />
          <span className="bone bone-text" />
          <span className="bone bone-text bone-link" />
        </div>
        <div className="price-tag">
          <span className="bone bone-price" />
        </div>
      </div>
      <span className="bone bone-text" />
      <span className="bone stage" />
      <div className="heading">
        <span className="bone bone-text" />
      </div>
      {Array.from({ length: 4 }, (_, row) => (
        <div key={row} className="bone-row">
          <span className="bone bone-text" />
          <span className="bone bone-text" />
        </div>
      ))}
    </div>
  );
}
