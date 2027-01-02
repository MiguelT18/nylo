import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { CALLBACK_PATH } from './auth.ts';
import { withTransition } from './transition.ts';

export type Route = { page: 'monitors' } | { page: 'products' } | { page: 'account' } | { page: 'monitor'; id: string } | { page: 'callback' } | { page: 'notFound' };

export const PRODUCTS_PATH = '/products';
export const ACCOUNT_PATH = '/account';

export function parseRoute(path: string): Route {
  const clean = path.replace(/\/+$/, '');
  if (clean === '') return { page: 'monitors' };
  if (clean === PRODUCTS_PATH) return { page: 'products' };
  if (clean === ACCOUNT_PATH) return { page: 'account' };
  if (clean === CALLBACK_PATH) return { page: 'callback' };
  const id = /^\/monitors\/([^/]+)$/.exec(clean)?.[1];
  return id ? { page: 'monitor', id } : { page: 'notFound' };
}

export const monitorPath = (id: string) => `/monitors/${id}`;

let moved = false;

/** Al cambiar de página dentro del panel, el foco pasa al título nuevo; al abrirlo, no. */
export const hasMoved = () => moved;

/** Dónde se quedó cada página del historial, para volver al mismo punto. */
const scrolls = new Map<string, number>();
const entry = () => (history.state as { key?: string } | null)?.key ?? '';
let current = '';

const listeners = new Set<() => void>();

/** Dibuja la página de la dirección actual y la deja a la altura `top`. */
function show(top: number, animated = true) {
  const route = parseRoute(location.pathname);
  const update = () => {
    moved = true;
    // Las animaciones de entrada son para la primera vez; después ya se mueve la transición.
    document.documentElement.dataset.moved = '';
    flushSync(() => {
      for (const notify of listeners) notify();
    });
    scrollTo(0, top);
  };
  if (animated) withTransition(update, route.page === 'monitor' ? route.id : null);
  else update();
}

export function navigate(path: string) {
  scrolls.set(current, scrollY);
  current = crypto.randomUUID();
  history.pushState({ key: current }, '', path);
  show(0);
}

// Las pruebas lo cargan sin navegador.
if (typeof window !== 'undefined') {
  current = entry();
  // El navegador movería la página antes de que esté dibujada.
  history.scrollRestoration = 'manual';
  addEventListener('pagehide', () => {
    history.scrollRestoration = 'auto';
  });
  addEventListener('popstate', (event) => {
    scrolls.set(current, scrollY);
    current = entry();
    // Algunos móviles ya animan el gesto de volver.
    show(scrolls.get(current) ?? 0, !event.hasUAVisualTransition);
  });
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

export const usePath = () => useSyncExternalStore(subscribe, () => location.pathname);
