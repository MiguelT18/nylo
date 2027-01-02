/**
 * Si al abrir hay que enseñar el esqueleto de la cuenta. La sesión está en
 * `chrome.storage`, que tarda en responder; esta marca se lee antes de pintar
 * (`public/first-paint.js`) y no guarda ningún dato de la persona.
 */
export function rememberSession(isSignedIn: boolean): void {
  if (isSignedIn) localStorage.setItem('nylo-signed-in', '1');
  else localStorage.removeItem('nylo-signed-in');
}
