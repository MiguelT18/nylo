import type { MouseEvent, ReactNode } from 'react';
import { navigate } from '../lib/route.ts';

interface Props {
  to: string;
  className?: string;
  /** `page`: la que se está viendo; `true`: la sección a la que pertenece. */
  current?: 'page' | 'true' | undefined;
  /** Nombre del enlace cuando dentro solo hay un icono. */
  label?: string;
  /** Antes de cambiar de página. */
  onPick?: () => void;
  children: ReactNode;
}

/** Cambia de página sin recargar; con Ctrl, Mayús o el botón central actúa el navegador. */
export function Link({ to, className, current, label, onPick, children }: Props) {
  const open = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onPick?.();
    navigate(to);
  };
  return (
    <a href={to} className={className} aria-current={current} aria-label={label} title={label} onClick={open}>
      {children}
    </a>
  );
}
