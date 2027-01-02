import { createClient } from '@supabase/supabase-js';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { ComponentProps } from 'react';
import type { Start } from '../src/popup/App.tsx';
import type { Frame as PopupFrame } from '../src/popup/components/Frame.tsx';

type FrameProps = ComponentProps<typeof PopupFrame>;

// Solo en desarrollo: las pantallas del popup con datos inventados, sin cuenta ni red.
// Sin `?screen=` las enseña todas juntas; `?lang=en` cambia el idioma.
const SCREENS = {
  entrar: 'Entrar',
  enviado: 'Enlace enviado',
  caducada: 'Sesión caducada',
  cargando: 'Cargando',
  elegir: 'Página de un producto',
  vigilado: 'Ya se vigila',
  sinPagina: 'Otra página',
  lleno: 'Plan lleno',
  fallo: 'No carga',
} as const;
type Screen = keyof typeof SCREENS;

const query = new URLSearchParams(location.search);
const screen = query.get('screen') as Screen | null;
const language = query.get('lang') === 'en' ? 'en' : 'es';
const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const WATCHED = [
  { id: '1', title: 'Ejemplo: teclado mecánico K2', status: 'ACTIVE', rule: 'PRICE_DROP', value: '89,90 €', lastCheckedAt: ago(12) },
  { id: '2', title: 'Ejemplo: teclado mecánico K2, disponibilidad', status: 'ERROR', rule: 'STOCK', value: 'En stock', lastCheckedAt: ago(1500) },
];

/** Responde como la base, sin salir a la red. */
async function answer(request: Request): Promise<Response> {
  if (screen === 'cargando') return new Promise(() => undefined);
  if (screen === 'fallo') return Response.json({ message: 'ejemplo' }, { status: 400 });
  const url = new URL(request.url);
  if (url.pathname.endsWith('/users')) {
    return Response.json({ email: 'ana@ejemplo.test', plan: screen === 'lleno' ? 'FREE' : 'PRO', language });
  }
  if (url.searchParams.has('url')) return Response.json(screen === 'vigilado' ? WATCHED : []);
  return Response.json([{ id: '1' }], { headers: { 'content-range': `0-0/${screen === 'lleno' ? 3 : 8}` } });
}

async function show(name: Screen, container: HTMLElement) {
  const tab = name === 'sinPagina' ? undefined : 'https://tienda.ejemplo.test/teclado';
  Object.assign(globalThis, {
    chrome: { tabs: { query: async () => [{ id: 1, url: tab }], create: () => undefined } },
  });
  const isOut = ['entrar', 'enviado', 'caducada'].includes(name);
  const saved = new Map(
    isOut ? [] : [['ejemplo', JSON.stringify({ access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Date.now() / 1000 + 3600, user: { id: '1' } })]],
  );
  const client = createClient('https://base.ejemplo.test', 'ejemplo', {
    auth: {
      storageKey: 'ejemplo',
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storage: {
        getItem: (key) => saved.get(key) ?? null,
        setItem: (key, value) => void saved.set(key, value),
        removeItem: (key) => void saved.delete(key),
      },
    },
    global: { fetch: async (input, init) => answer(new Request(input, init)) },
  });
  const start: Start = {
    language,
    pending: name === 'enviado' ? { email: 'ana@ejemplo.test', sentAt: Date.now() } : null,
    returning: !isOut,
  };
  await import('../src/popup/styles.css');
  const { App } = await import('../src/popup/App.tsx');
  if (name === 'caducada') {
    const { translator } = await import('../src/i18n/index.ts');
    const { Frame } = await import('../src/popup/components/Frame.tsx');
    const { SignIn } = await import('../src/popup/components/SignIn.tsx');
    const t = translator(language);
    const form = createElement(SignIn, { t, language, client, expired: true, initialEmail: '', onSent: () => undefined });
    createRoot(container).render(createElement(Frame, { t, language, onLanguage: () => undefined } as unknown as FrameProps, form));
    return;
  }
  createRoot(container).render(createElement(App, { client, start }));
}

if (screen) {
  void show(screen, root);
} else {
  root.style.cssText = 'display:flex;flex-wrap:wrap;gap:24px;padding:24px;font-family:system-ui';
  for (const [name, label] of Object.entries(SCREENS)) {
    const figure = document.createElement('figure');
    const frame = document.createElement('iframe');
    figure.style.margin = '0';
    frame.title = label;
    frame.src = `?screen=${name}&lang=${language}`;
    frame.style.cssText = 'display:block;width:360px;height:600px;margin-top:8px;border:0;border-radius:12px;box-shadow:0 4px 24px #0004';
    figure.append(label, frame);
    root.append(figure);
  }
}
