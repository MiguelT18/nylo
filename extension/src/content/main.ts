import { translator } from '../i18n/index.ts';
import type { PickReply, PickRequest, SaveReply, SaveRequest } from '../lib/messages.ts';
import { openPicker } from './picker.ts';
import { isShopify } from './reading.ts';

// El popup vuelve a poner este archivo cada vez que se pulsa: solo cuenta la primera.
const scope = globalThis as { nyloSelector?: true };

if (!scope.nyloSelector) {
  scope.nyloSelector = true;
  let close: (() => void) | undefined;

  chrome.runtime.onMessage.addListener((request: PickRequest, sender, reply: (answer: PickReply) => void) => {
    if (sender.id !== chrome.runtime.id || request?.type !== 'nylo:pick') return;
    close?.();
    if (isShopify(document, location.hostname)) {
      reply('shopify');
      return;
    }
    const t = translator(request.language);
    close = openPicker({
      t,
      language: request.language,
      plan: request.plan,
      monitorId: request.monitorId,
      // Falla si la extensión se actualizó con la página abierta.
      save: async (choice) => {
        const message: SaveRequest = { type: 'nylo:save', choice };
        try {
          return await chrome.runtime.sendMessage<SaveRequest, SaveReply>(message);
        } catch {
          return 'errors.NOT_SAVED';
        }
      },
    });
    reply('picking');
  });
}
