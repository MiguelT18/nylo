import { createAuth } from '@nylo/session';
import { storage } from './storage.ts';

export { checkEmail, secondsToResend, type PendingLink, type Restored } from '@nylo/session';

export const { sendMagicLink, startGoogle, readPendingLink, forgetPendingLink, restoreSession, finishSignIn } = createAuth(
  storage,
  '/auth.html',
);
