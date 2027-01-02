import { toPageUrl } from '@nylo/shared';
import type { PickReply, PickRequest } from './messages.ts';

export interface Page {
  tabId: number;
  url: string;
}

/** La página que la persona tiene delante; `null` si no es una web. */
export async function readPage(): Promise<Page | null> {
  // En la vista previa web no hay pestañas que mirar.
  if (!globalThis.chrome?.tabs) return null;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url ? toPageUrl(tab.url) : null;
  return tab?.id === undefined || url === null ? null : { tabId: tab.id, url };
}

/**
 * Empieza a elegir en la página. Nylo solo entra en ella ahora, con el permiso
 * `activeTab` que da pulsar su icono. `blocked`: el navegador no lo deja.
 */
export async function startPicking(tabId: number, request: Omit<PickRequest, 'type'>): Promise<PickReply | 'blocked'> {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['selector.js'] });
    return await chrome.tabs.sendMessage<PickRequest, PickReply>(tabId, { type: 'nylo:pick', ...request });
  } catch {
    return 'blocked';
  }
}

/** Abre una dirección en una pestaña; el popup se cierra solo al perder el foco. */
export function openPage(url: string): void {
  if (globalThis.chrome?.tabs) void chrome.tabs.create({ url });
  else location.assign(url);
}
