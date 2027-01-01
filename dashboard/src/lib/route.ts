import { useSyncExternalStore } from 'react';
import { CALLBACK_PATH } from './auth.ts';

export type Route = { page: 'monitors' } | { page: 'products' } | { page: 'monitor'; id: string } | { page: 'callback' } | { page: 'notFound' };

export const PRODUCTS_PATH = '/products';

export function parseRoute(path: string): Route {
  const clean = path.replace(/\/+$/, '');
  if (clean === '') return { page: 'monitors' };
  if (clean === PRODUCTS_PATH) return { page: 'products' };
  if (clean === CALLBACK_PATH) return { page: 'callback' };
  const id = /^\/monitors\/([^/]+)$/.exec(clean)?.[1];
  return id ? { page: 'monitor', id } : { page: 'notFound' };
}

export const monitorPath = (id: string) => `/monitors/${id}`;

const CHANGED = 'nylo-route';

let moved = false;

/** Al cambiar de página dentro del panel, el foco pasa al título nuevo; al abrirlo, no. */
export const hasMoved = () => moved;

export function navigate(path: string) {
  history.pushState(null, '', path);
  scrollTo(0, 0);
  dispatchEvent(new Event(CHANGED));
}

function subscribe(onChange: () => void) {
  const notify = () => {
    moved = true;
    onChange();
  };
  addEventListener('popstate', notify);
  addEventListener(CHANGED, notify);
  return () => {
    removeEventListener('popstate', notify);
    removeEventListener(CHANGED, notify);
  };
}

export const usePath = () => useSyncExternalStore(subscribe, () => location.pathname);
