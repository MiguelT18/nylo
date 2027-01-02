import type { ReactNode } from 'react';

/**
 * La etiqueta de precio grande, colgada de su hilo, igual que en la entrada del
 * panel. El papel va en una capa aparte para que su recorte no se coma el foco.
 */
export const Tag = ({ side, children }: { side: 'front' | 'back'; children: ReactNode }) => (
  <div className={`gate gate-${side}`}>
    <span className="sheet sheet-behind" aria-hidden="true" />
    <div className="turn">
      <span className="sheet" aria-hidden="true" />
      {children}
    </div>
  </div>
);

// Anchos de las barras del código: solo dibujo.
const BARS = [4, 2, 2, 4, 2, 2, 4, 2, 2, 4, 2, 2, 4, 2];

/** La etiqueta pequeña que cuelga de la cabecera: el valor que se vigila o una mira esperando uno. */
export const HangingTag = ({ value, hot }: { value: string; hot: boolean }) => (
  <svg className={hot ? 'hang hang-hot' : 'hang'} viewBox="-68 -72 136 264" aria-hidden="true">
    <path className="hang-thread" d="M0-72V28" />
    <path d="M-66 30 0 0 66 30V176q0 14-14 14H-52q-14 0-14-14Z" />
    <circle cy="28" r="8" />
    {value ? (
      <text y="106" fontSize={Math.min(32, 200 / value.length)}>
        {value}
      </text>
    ) : (
      <path className="hang-target" d="M0 68v12M0 112v12M-28 96h12M16 96h12M0 82a14 14 0 1 0 0 28 14 14 0 0 0 0-28z" />
    )}
    {BARS.map((width, index) => (
      // oxlint-disable-next-line react/no-array-index-key -- un dibujo fijo, que no se reordena
      <rect key={index} x={-42 + index * 6} y="146" width={width} height="22" />
    ))}
  </svg>
);
