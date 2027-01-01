/* La forma de lo que está por llegar (DEC-041), con las mismas cajas que el contenido. */

const GROUPS = [2, 3, 3];

export function ListSkeleton() {
  return (
    <div className="ticket" aria-hidden="true">
      <span className="bone bone-title" />
      <span className="bone bone-text" />
      {GROUPS.map((rows, group) => (
        <div key={group} className="group">
          <div className="bone-heading">
            <span className="bone bone-text" />
          </div>
          <ul>
            {Array.from({ length: rows }, (_, row) => (
              <li key={row} className="row">
                <span className="bone bone-name" />
                <span className="bone bone-value" />
                <span className="bone bone-status" />
                <span className="bone bone-spark" />
                <span className="bone bone-before" />
              </li>
            ))}
          </ul>
        </div>
      ))}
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
