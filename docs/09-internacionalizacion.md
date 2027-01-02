# 09 — Internacionalización (i18n)

## Alcance

- **Idiomas iniciales:** español (`es`) e inglés (`en`), según RNF-03.
- **Ámbitos cubiertos:** popup de la extensión, selector visual (instrucciones y overlay), panel web, mensajes de error/validación, notificaciones de email y Telegram, estados y etiquetas.
- **Sin textos hardcodeados** en componentes; todos los textos visibles pasan por el diccionario.

## Fuente de idioma

| Contexto | Fuente | Persistencia |
|---|---|---|
| Usuario autenticado | `users.language` (`'es'` por defecto) | PostgreSQL |
| Antes de autenticarse / selector de idioma en login | Preferencia local de la extensión o `localStorage` del panel | `chrome.storage.local` / `localStorage` |
| Alertas del servidor | `users.language` del propietario del monitor | Resuelto por el motor antes de enviar |
| Cambio de idioma | Escritura en `users.language` + estado local | Inmediato en UI; siguientes alertas usan el nuevo idioma |

- El idioma por defecto es `es` (`users.language CHAR(2) DEFAULT 'es'`).
- Valores permitidos: `'es'` y `'en'` (validado en BD y en TypeScript).
- Si el idioma guardado no existe en los diccionarios, se cae a `es`.

## Ubicación de diccionarios

```text
extension/src/i18n/
  es.json
  en.json
dashboard/src/i18n/
  es.json
  en.json
```

- Los diccionarios son **JSON planos con claves con puntos** (`"auth.signInGoogle"`) para facilitar búsqueda y diff; no requieren librería pesada.
- Estructura de claves: `<área>.<acción|etiqueta>` en inglés, valores en el idioma correspondiente.
- Las claves deben ser idénticas en `es.json` y `en.json`; un test de paridad falla si falta alguna.

## Catálogo de claves

| Clave | `es` | `en` |
|---|---|---|
| `app.name` | Nylo | Nylo |
| `app.tagline` | Monitor de precios y stock para e-commerce | Price and stock monitor for e-commerce |
| `auth.signInGoogle` | Continuar con Google | Continue with Google |
| `auth.magicLink` | Enviar enlace mágico | Send magic link |
| `auth.magicLinkSent` | Revisa tu correo para continuar | Check your email to continue |
| `auth.signOut` | Cerrar sesión | Sign out |
| `auth.title` | Entra con tu correo | Sign in with your email |
| `auth.noPassword` | Sin contraseñas. Te enviamos un enlace y listo. | No passwords. We'll email you a link. |
| `auth.emailLabel` | Tu correo | Your email |
| `auth.emailRequired` | Escribe tu correo. | Enter your email. |
| `auth.emailInvalid` | Revisa el correo. Debe ser como nombre@tienda.com. | Check the email. It should look like name@store.com. |
| `auth.sending` | Enviando… | Sending… |
| `auth.sentTo` | Enviamos un enlace a {email}. Ábrelo en este mismo navegador. | We sent a link to {email}. Open it in this same browser. |
| `auth.resend` | Reenviar enlace | Resend link |
| `auth.resendIn` | Reenviar en {seconds} s | Resend in {seconds} s |
| `auth.changeEmail` | Usar otro correo | Use another email |
| `auth.tooMany` | Demasiados intentos seguidos. Espera unos minutos. | Too many attempts. Wait a few minutes. |
| `auth.unavailable` | El acceso no está disponible en esta versión. | Sign-in isn't available in this version. |
| `auth.offline` | No hay conexión. Tu sesión sigue guardada. | You're offline. You're still signed in. |
| `auth.welcome` | Ya estás dentro | You're in |
| `auth.welcomeHelp` | Abre Nylo desde la barra del navegador. | Open Nylo from your browser's toolbar. |
| `auth.linkInvalid` | Este enlace ya no sirve | This link no longer works |
| `auth.linkInvalidHelp` | Caduca en una hora y vale una sola vez. Pide otro desde Nylo, en este mismo navegador. | It expires in an hour and works once. Ask for another one from Nylo, in this same browser. |
| `auth.closeTab` | Cerrar esta pestaña | Close this tab |
| `home.empty` | Todavía no vigilas ningún producto | You're not watching any products yet |
| `home.soon` | Muy pronto podrás añadirlos desde aquí. | You'll be able to add them here very soon. |
| `home.usage` | {count} de {max} en uso | {count} of {max} in use |
| `home.plan` | Plan {plan} | {plan} plan |
| `nav.monitors` | Monitores | Monitors |
| `nav.history` | Historial | History |
| `nav.settings` | Configuración | Settings |
| `monitors.add` | Añadir monitor | Add monitor |
| `monitors.urlLabel` | URL del producto competidor | Competitor product URL |
| `monitors.titleLabel` | Nombre del producto | Product name |
| `monitors.alertRule` | Regla de alerta | Alert rule |
| `monitors.rule.any` | Cualquier cambio | Any change |
| `monitors.rule.priceDrop` | Bajada de precio | Price drop |
| `monitors.rule.stock` | Cambio de stock | Stock change |
| `monitors.interval` | Frecuencia de revisión | Check frequency |
| `monitors.interval.everyHours` | Cada {hours} h | Every {hours} h |
| `monitors.lastChecked` | Última revisión: {when} | Last checked: {when} |
| `monitors.neverChecked` | Pendiente de revisión | Not checked yet |
| `monitors.checkNow` | Revisar ahora | Check now |
| `monitors.pause` | Pausar | Pause |
| `monitors.resume` | Reanudar | Resume |
| `monitors.delete` | Eliminar | Delete |
| `monitors.deleteConfirm` | ¿Eliminar este monitor y su historial? | Delete this monitor and its history? |
| `monitors.reselect` | Volver a seleccionar elemento | Select element again |
| `monitors.shopifyDetected` | Tienda Shopify detectada | Shopify store detected |
| `monitors.selector.title` | Elige el precio o el stock | Choose the price or the stock |
| `monitors.selector.hint` | Haz clic en lo que quieres vigilar | Click what you want to watch |
| `monitors.selector.watchPrice` | Vigilar este precio | Watch this price |
| `monitors.selector.cancel` | Cancelar | Cancel |
| `status.ACTIVE` | Activo | Active |
| `status.PAUSED` | Pausado | Paused |
| `status.ERROR` | Error | Error |
| `stock.IN_STOCK` | En stock | In stock |
| `stock.OUT_OF_STOCK` | Agotado | Out of stock |
| `reading.unknown` | No lo sé | I don't know |
| `plans.limitReached` | Has alcanzado el límite de tu plan. Actualiza a Pro. | You've reached your plan limit. Upgrade to Pro. |
| `plans.intervalNotAllowed` | Tu plan no permite esta frecuencia. | Your plan doesn't allow this frequency. |
| `plans.name.FREE` | Gratis | Free |
| `plans.name.PRO` | Pro | Pro |
| `plans.name.AGENCY` | Agencia | Agency |
| `history.exportCsv` | Exportar CSV | Export CSV |
| `history.empty` | Todavía no hay cambios registrados | No changes recorded yet |
| `csv.product` | Producto | Product |
| `csv.url` | URL | URL |
| `csv.date` | Fecha (UTC) | Date (UTC) |
| `csv.value` | Valor | Value |
| `csv.currency` | Moneda | Currency |
| `csv.original` | Texto de la tienda | Store text |
| `settings.language` | Idioma | Language |
| `settings.language.es` | Español | Spanish |
| `settings.language.en` | Inglés | English |
| `settings.telegram` | Vincular Telegram | Link Telegram |
| `settings.telegram.linked` | Telegram vinculado | Telegram linked |
| `settings.telegram.unlink` | Desvincular | Unlink |
| `common.save` | Guardar | Save |
| `common.cancel` | Cancelar | Cancel |
| `common.loading` | Cargando… | Loading… |
| `common.retry` | Reintentar | Retry |
| `common.error` | Algo salió mal. Inténtalo de nuevo. | Something went wrong. Please try again. |
| `errors.PLAN_LIMIT_REACHED` | Has alcanzado el límite de tu plan. Actualiza a Pro. | You've reached your plan limit. Upgrade to Pro. |
| `errors.PLAN_INTERVAL_NOT_ALLOWED` | Tu plan no permite esta frecuencia. | Your plan doesn't allow this frequency. |
| `errors.INVALID_URL` | Introduce una URL válida de producto. | Enter a valid product URL. |
| `errors.INVALID_PRICE` | No se pudo leer un precio válido. | Couldn't read a valid price. |
| `errors.UNKNOWN_STOCK` | No sabemos si hay stock: la tienda no lo dice con claridad. | We don't know if it's in stock: the store doesn't say clearly. |
| `errors.EXTRACTION_FAILED` | No se pudo leer el producto. Revisa la URL o vuelve a seleccionar el elemento. | Couldn't read the product. Check the URL or select the element again. |
| `errors.UNAUTHORIZED` | Tu sesión ha caducado. Inicia sesión de nuevo. | Your session expired. Please sign in again. |
| `alert.emailSubject` | Alerta de cambio: {title} | Price alert: {title} |
| `alert.before` | Antes | Before |
| `alert.after` | Ahora | Now |
| `alert.rule` | Regla | Rule |
| `alert.reviewedAt` | Revisado | Checked |
| `alert.product` | Producto | Product |
| `failure.emailSubject` | No podemos leer: {title} | We can't read: {title} |

## Formatos por locale

- **Fechas:** usar `Intl.DateTimeFormat(locale)` con `dateStyle`/`timeStyle` o patrón corto; nunca concatenar fechas manualmente.
- **«Hace X min»:** calcular la diferencia relativa desde `last_checked_at` y formatear con `Intl.RelativeTimeFormat(locale, { numeric: 'auto' })` (p. ej. «hace 5 minutos» / «5 minutes ago»).
- **Números y moneda:** los precios se capturan y almacenan como texto crudo; el valor normalizado se muestra con `formatPrice(precio, locale)` de `packages/shared`, sin asumir moneda. No se usa `Intl.NumberFormat`, que en español separa los miles con punto. En `es`, los miles se separan siempre con un espacio que no parte la línea y los decimales con coma: `1 299,50` (DEC-020). En `en` se mantiene `1,299.50`. La moneda se muestra con el símbolo capturado o la del sitio.
- **Zona horaria:** mostrar en la zona local del navegador; en emails, incluir zona o usar UTC explícito en el pie.

## Notificaciones

- El motor de revisión resuelve las claves `alert.*` y `failure.*` de `supabase/functions/_shared/i18n/{es,en}.json` con el diccionario correspondiente a `users.language` **en el momento del envío**.
- El asunto del email es `alert.emailSubject` (`es`: «Alerta de cambio: {title}»; `en`: «Price alert: {title}»).
- El mensaje de Telegram usa el mismo cuerpo en texto plano.
- Los enlaces al panel usan `DASHBOARD_URL` y no contienen texto traducible salvo etiquetas.

## Convenciones para añadir textos

1. Añadir la clave en `es.json` y `en.json` en el mismo cambio.
2. Usar interpolación `{variable}` simple; no incrustar HTML.
3. Evitar concatenar fragmentos traducibles (usar plantillas completas).
4. Para plurales, crear claves explícitas (`one`/`other`) si el caso surge; el MVP evita plurales complejos.
5. Las claves de error usan el código del backend (`errors.<CODE>`).

## Pruebas

- Test de paridad de claves `es.json` ↔ `en.json`.
- Test de que no hay textos literales visibles en componentes (revisión manual o lint de i18n).
- Test de renderizado en ambos idiomas para popup, panel, selector y mensajes de alerta.
- Verificar cambio de idioma persiste en `users.language` y se aplica a la siguiente alerta enviada.
