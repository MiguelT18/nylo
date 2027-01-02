import { createAuth } from '@nylo/session';
import { storage } from './storage.ts';

export const CALLBACK_PATH = '/auth/callback';

export const { sendMagicLink, startGoogle, readPendingLink, forgetPendingLink, restoreSession, finishSignIn } = createAuth(
  storage,
  CALLBACK_PATH,
);

const RETURN = 'nylo-return';
const LEFT = 'nylo-left';

/** La página en la que se pidió el enlace, que se abre en otra pestaña o más tarde. */
export const rememberPage = (path: string) => storage.setItem(RETURN, path);

/** Adónde volver tras entrar: solo páginas propias del panel. */
export async function takePage(isPage: (path: string) => boolean): Promise<string> {
  const path = await storage.getItem(RETURN);
  await storage.removeItem(RETURN);
  return path && isPage(path) ? path : '/';
}

/** Se anota para no confundir una salida querida, también desde otra pestaña, con una sesión caducada. */
export const noteSignOut = (now = Date.now()) => storage.setItem(LEFT, String(now));

export async function leftOnPurpose(now = Date.now()): Promise<boolean> {
  return now - Number(await storage.getItem(LEFT)) < 10_000;
}
