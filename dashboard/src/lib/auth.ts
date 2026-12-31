import { createAuth } from '@nylo/session';
import { storage } from './storage.ts';

export const CALLBACK_PATH = '/auth/callback';

export const { sendMagicLink, readPendingLink, forgetPendingLink, restoreSession, finishSignIn } = createAuth(
  storage,
  CALLBACK_PATH,
);
