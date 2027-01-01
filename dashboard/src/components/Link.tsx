import type { MouseEvent, ReactNode } from 'react';
import { navigate } from '../lib/route.ts';

/** Cambia de página sin recargar; con Ctrl, Mayús o el botón central actúa el navegador. */
export function Link({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  const open = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to);
  };
  return (
    <a href={to} className={className} onClick={open}>
      {children}
    </a>
  );
}
