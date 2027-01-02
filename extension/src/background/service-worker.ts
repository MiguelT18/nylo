import type { SaveReply, SaveRequest } from '../lib/messages.ts';
import { saveChoice } from '../lib/monitors.ts';
import { supabase } from '../lib/supabase.ts';

const originOf = (url: string | undefined) => (url && URL.canParse(url) ? new URL(url).origin : null);

chrome.runtime.onMessage.addListener((message: SaveRequest, sender, reply: (answer: SaveReply) => void) => {
  if (sender.id !== chrome.runtime.id || message?.type !== 'nylo:save') return false;
  // Solo se guarda la página desde la que se eligió.
  const isSamePage = sender.tab && originOf(sender.url) === originOf(message.choice.url);
  if (!supabase || !isSamePage) {
    reply('errors.NOT_SAVED');
    return false;
  }
  saveChoice(supabase, message.choice).then(reply, () => reply('errors.NOT_SAVED'));
  return true;
});
