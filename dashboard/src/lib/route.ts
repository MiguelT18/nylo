import { useSyncExternalStore } from 'react';
import { CALLBACK_PATH } from './auth.ts';

export type Route = { page: 'monitors' } | { page: 'monitor'; id: string } | { page: 'callback' } | { page: 'notFound' };

export function parseRoute(path: string): Route {
  const clean = path.replace(/\/+$/, '');
  if (clean === '') return { page: 'monitors' };
  if (clean === CALLBACK_PATH) return { page: 'callback' };
  const id = /^\/monitors\/([^/]+)$/.exec(clean)?.[1];
  return id ? { page: 'monitor', id } : { page: 'notFound' };
}

export const monitorPath = (id: string) => `/monitors/${id}`;

const CHANGED = 'nylo-route';

export function navigate(path: string) {
  history.pushState(null, '', path);
  dispatchEvent(new Event(CHANGED));
}

function subscribe(notify: () => void) {
  addEventListener('popstate', notify);
  addEventListener(CHANGED, notify);
  return () => {
    removeEventListener('popstate', notify);
    removeEventListener(CHANGED, notify);
  };
}

export const usePath = () => useSyncExternalStore(subscribe, () => location.pathname);
