# 12 — Despliegue y operación

## Entornos

| Entorno | Supabase | Panel web | Extensión | Uso |
|---|---|---|---|---|
| **Local** | Supabase CLI / proyecto de desarrollo | Vite dev server | Carga desempaquetada en Chrome/Brave/Opera | Desarrollo y pruebas |
| **Staging (recomendado)** | Proyecto Supabase separado o rama | Preview de Vercel | Build de staging cargada manualmente | Validación con tiendas reales |
| **Producción** | Proyecto Supabase de producción | Dominio principal en Vercel | Paquete publicado en Chrome Web Store | Clientes reales |

Regla: los secretos de producción nunca se usan en desarrollo. Cada entorno tiene su propio proyecto/credenciales de Supabase, bot de Telegram (o chat de pruebas) y clave de Resend.

## Configuración inicial

### 1. Supabase

```text
supabase init
supabase link --project-ref <PROJECT_REF>
supabase db push          # aplica supabase/migrations/0001_init.sql
supabase functions deploy check-monitors
supabase functions deploy mor-webhook
```

- Aplicar la migración `0001_init.sql` (enums, tablas, trigger `handle_new_user`, trigger de cuotas, RLS, `webhook_events`).
- Activar en Auth los proveedores **Google** y **Email OTP / Magic Link**; deshabilitar contraseñas.
- Configurar las URLs de redirección permitidas:
  - panel: `https://<dominio>/auth/callback` (y previews de Vercel si aplica);
  - extensión: `chrome-extension://geaaodglplblnpekempdgbkhnhimelpe/auth.html`. El campo `key` del manifiesto fija ese identificador en desarrollo; Chrome Web Store asigna el suyo, así que al publicar (T-009) hay que quitar `key` del paquete, añadir aquí la dirección nueva y copiar al manifiesto la clave pública que dé la tienda.
- **Google** (T-012). Las credenciales las crea Miguel; el secreto solo va en Supabase, nunca en `.env` ni en el repositorio:
  1. En [Google Cloud](https://console.cloud.google.com/auth/overview), crear un proyecto y configurar la pantalla de consentimiento: tipo **Externo**, nombre Nylo, correo de contacto y política de privacidad. Solo los permisos `email` y `profile`.
  2. Crear un cliente de OAuth de tipo **Aplicación web**, con `https://<PROJECT_REF>.supabase.co/auth/v1/callback` como URI de redirección autorizado.
  3. En Supabase, *Authentication → Providers → Google*: activarlo y pegar el ID de cliente y el secreto.
  4. Comprobar que las dos URLs de redirección de arriba están permitidas.
  5. La extensión lo nota sola (`DEC-069`). Para el panel, poner `VITE_GOOGLE_SIGN_IN=true` en `.env` y en Vercel, y volver a compilar: sin ella, el botón no sale (`DEC-062`).
  6. Para que entre cualquiera, pasar la aplicación de Google de «Prueba» a «En producción»: en prueba solo entran los correos que se añadan a mano.
- Configurar el correo de Auth: copiar [`magic-link.html`](../supabase/templates/magic-link.html) y su asunto de `supabase/config.jsonc` en las plantillas **Confirm signup** (primer acceso) y **Magic Link** (los siguientes). Configurar SMTP propio (Resend): el correo incluido en Supabase solo sirve para pruebas y envía muy pocos.

### 2. Secretos de Edge Functions

```text
supabase secrets set \
  CRON_SECRET=... \
  TELEGRAM_BOT_TOKEN=... \
  RESEND_API_KEY=... \
  ALERT_EMAIL_FROM="Nylo <alertas@tudominio.com>" \
  MOR_PROVIDER=... \
  MOR_WEBHOOK_SECRET=... \
  REVIEW_BATCH_SIZE=5 \
  DASHBOARD_URL=https://<dominio del panel> \
  FETCH_TIMEOUT_MS=15000
```

- `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` los inyecta Supabase en Edge Functions; aun así se documentan en `.env.example` para pruebas locales.
- No versionar secretos; `.env` está en `.gitignore`.

### 3. Programación del motor de revisión

La función exige su secreto o una sesión, así que se despliega con `verify_jwt = false` (ya está en `supabase/config.jsonc`). Antes de desplegarla debe estar aplicada la migración `0010`.

En el SQL Editor de Supabase, con las extensiones `pg_cron` y `pg_net` activadas y el mismo valor que `CRON_SECRET`:

```sql
select vault.create_secret('<CRON_SECRET>', 'cron_secret');

select cron.schedule('check-monitors', '0 * * * *', $$
  select net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/check-monitors',
    headers := jsonb_build_object(
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    )
  );
$$);
```

La función responde `202` en el acto y sigue trabajando. Va por lotes de 5 porque cada llamada tiene [2 s de CPU](https://supabase.com/docs/guides/functions/limits); si uno sale lleno, pide el siguiente. Sin `RESEND_API_KEY` o `TELEGRAM_BOT_TOKEN` revisa igual, no envía nada y lo anota como `NOT_CONFIGURED`.

- **Opción A (recomendada):** cron de Supabase (`pg_cron` + `pg_net`) o programación de la Edge Function cada hora (`0 * * * *`) llamando a `check-monitors` con la cabecera `x-cron-secret: <CRON_SECRET>`.
- **Opción B:** Cloudflare Worker con Cron Trigger que invoque la misma lógica/endpoint cada hora.
- La función valida `CRON_SECRET` (o firma equivalente) y rechaza invocaciones no autorizadas.
- Alternativa sin esperar a la hora exacta: el usuario puede usar «Revisar ahora» (RF-04).

### 4. Panel web (Vercel)

```text
cd dashboard
pnpm build
# Vercel: framework Vite, output dist
```

Variables de entorno en Vercel:

| Variable | Entorno | Descripción |
|---|---|---|
| `VITE_SUPABASE_URL` | Production / Preview / Development | URL del proyecto Supabase |
| `VITE_SUPABASE_ANON_KEY` | idem | Clave anónima (protegida por RLS) |
| `VITE_GOOGLE_SIGN_IN` | idem | `true` solo con Google activado en Supabase |
| `VITE_DASHBOARD_URL` | idem | URL pública del panel (callbacks y enlaces) |
| `VITE_APP_NAME` | idem | Nombre visible de marca |

La clave `service_role` **nunca** se configura en Vercel.

### 5. Extensión

- Build con Vite a `dist/`.
- `manifest.json` con MV3, permisos mínimos, `host_permissions: ["<all_urls>"]`, CSP sin scripts remotos.
- Subir el ZIP a **Chrome Web Store** (Días 10–11) con capturas, descripción en `es`/`en`, política de privacidad y justificación de permisos.
- Publicar también para Brave y Opera (misma base Chromium; verificar tiendas respectivas si se distribuye allí).

### 6. Telegram

1. Crear bot con `@BotFather` y guardar `TELEGRAM_BOT_TOKEN` como secreto.
2. Implementar vinculación por código de un solo uso (ver [Procesos](05-procesos-de-negocio.md#vinculación-de-telegram)).
3. Guardar `users.telegram_chat_id` tras la vinculación.
4. Probar envío real en staging antes de habilitar `PRO` en producción.

### 7. Resend

- Verificar dominio remitente (SPF/DKIM) y usar un remitente `ALERT_EMAIL_FROM`.
- Configurar la clave `RESEND_API_KEY` solo en Edge Functions.
- Emails de alerta en texto/HTML simple con enlace al producto y al panel.

### 8. Merchant of Record

- Configurar en el MoR los productos/precios que correspondan a `PRO` ($19/mes) y `AGENCY` ($49/mes).
- Apuntar el webhook a `https://<proyecto>.supabase.co/functions/v1/mor-webhook`.
- Guardar `MOR_WEBHOOK_SECRET`; verificar firma en cada petición.
- Enviar `user_id` (o email) como metadato al crear el checkout para asociar el evento.
- Probar eventos `subscription.created`, `subscription.updated` y `subscription.canceled` en staging, incluidos duplicados.

## Landing de lista de espera

`pnpm build` la deja en `landing/dist` como sitio estático. Lee del `.env` de la raíz, al compilar, `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` y `PUBLIC_SITE_URL` ([`.env.example`](../.env.example)). Sin las dos primeras, el formulario dice que el registro no está disponible. Las migraciones `0004` a `0006` ya están en producción.

La política de privacidad está en [`landing/src/privacy/`](../landing/src/privacy/es.md), igual en los dos idiomas. El nombre y el domicilio del responsable no van al repositorio, que es público: se ponen al compilar desde `PUBLIC_LEGAL_NAME` y `PUBLIC_LEGAL_ADDRESS`. Si faltan, el párrafo del responsable se sustituye por uno sin esos datos, con el correo de contacto. La fecha está en [`updated.json`](../landing/src/privacy/updated.json): el hook de commit la pone al día cuando cambia el texto, y una prueba falla si no coincide (`node scripts/stamp-privacy.ts`).

En Vercel, el proyecto usa `landing` como carpeta raíz y necesita esas variables y las dos de Supabase; si falta alguna, la compilación de producción falla. [`landing/vercel.json`](../landing/vercel.json) solo despliega desde `main`. Está publicada en <https://nylo.vercel.app>, que es el valor de `PUBLIC_SITE_URL`; si se añade un dominio, hay que cambiarlo y volver a desplegar.

## Matriz de secretos y visibilidad

| Variable | Dónde vive | Visible en cliente |
|---|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | `extension` build, Vercel | Sí (protegido por RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | Edge Functions / local | **No** |
| `CRON_SECRET` | Edge Functions / scheduler | **No** |
| `TELEGRAM_BOT_TOKEN` | Edge Functions | **No** |
| `RESEND_API_KEY`, `ALERT_EMAIL_FROM` | Edge Functions | **No** |
| `MOR_WEBHOOK_SECRET` | Edge Functions / MoR | **No** |

## Observabilidad y operación

- **Logs estructurados** en Edge Functions: `{ event, monitor_id, user_id, duration_ms, error_code }`; nunca loguear tokens ni emails completos.
- **Alertas operativas:** si el cron falla o el porcentaje de extracciones fallidas supera un umbral (p. ej. 20 % en una hora), enviar aviso al canal interno.
- **Métricas mínimas:** monitores activos por plan, ejecuciones del cron, duración media, tasa de `ERROR`, alertas enviadas/fallidas por canal, webhooks procesados/duplicados.
- **Trazabilidad de revisión:** `last_checked_at` en monitores; logs del cron con inicio/fin.
- **Privacidad en logs:** no incluir cuerpos completos de páginas ni tokens de sesión.

## Copias de seguridad y retención

- Supabase realiza backups automáticos según el plan contratado; verificar política en producción.
- Datos críticos: `users`, `monitors`, `history`, `webhook_events`. Un backup lógico periódico (`pg_dump`) es recomendable antes de migraciones.
- Retención de historial: completa para `PRO`/`AGENCY`; para `FREE` se puede aplicar limpieza de registros antiguos (decisión derivada, fuera del MVP si no se implementa).
- Borrado de cuenta: cascada sobre `monitors` e `history`.

## Costos (RNF-04)

Objetivo: **costo fijo cercano a cero durante la validación**.

| Servicio | Plan inicial | Costo esperado |
|---|---|---|
| Supabase | Free / Pro según uso | $0 en validación; Pro cuando se requiera producción estable |
| Vercel | Hobby / Pro | $0 en validación |
| Resend | Free (límite diario/mensual) | $0 en validación |
| Telegram Bot API | Gratuito | $0 |
| Chrome Web Store | Tarifa única de desarrollador | Costo puntual (no es servidor) |
| Dominio | Registro anual | Costo fijo bajo |
| MoR | Comisión por transacción | Variable, solo sobre ventas |

Palancas de control: cuotas por plan, lotes del cron, timeout de fetch, caché evitando consultas redundantes y ausencia de servidores dedicados.

## Runbook rápido

| Síntoma | Diagnóstico | Acción |
|---|---|---|
| Muchos monitores en `ERROR` | Tienda cambió DOM o bloquea acceso | Revisar logs de extracción; usar «Volver a seleccionar elemento»; considerar fallback |
| El cron no se ejecuta | Programación/secret mal configurados | Verificar cron y `CRON_SECRET`; invocar manualmente la función con el secreto |
| Alertas no llegan | Tokens/remitente mal configurados o cuota | Revisar logs Resend/Telegram; verificar `telegram_chat_id`, plan y `ALERT_EMAIL_FROM` |
| Plan no cambia tras pago | Webhook no llega o firma inválida | Revisar entregas del MoR, `MOR_WEBHOOK_SECRET` y tabla `webhook_events` |
| Webhook duplicado | Reintento del proveedor | Esperado: `event_id` repetido se ignora y responde 200 |
| Usuario no puede iniciar sesión | Redirect URI no permitida | Revisar URLs de Auth en Supabase y origen de la extensión |

## Lista de verificación de despliegue

- [ ] Migración aplicada y RLS verificada con usuario de prueba.
- [ ] Trigger de alta de usuario y trigger de cuotas funcionando.
- [ ] Edge Functions desplegadas y secretos configurados.
- [ ] Cron horario activo y protegido con `CRON_SECRET`.
- [ ] Panel en Vercel con variables `VITE_*` correctas.
- [ ] Auth Google + Magic Link probados en panel y extensión.
- [ ] Telegram y Resend probados en staging.
- [ ] Webhook del MoR verificado (incluido duplicado) en staging.
- [ ] Extensión empaquetada con versión, iconos, capturas y privacidad.
- [ ] Logs y alertas operativas activas.

## Rollback

- **Migraciones:** mantener migraciones hacia adelante; para emergencias, restaurar backup o aplicar migración correctiva. Probar siempre en staging antes de producción.
- **Edge Functions:** conservar la versión anterior desplegada/etiquetada y volver a desplegarla si una release rompe el motor.
- **Panel:** Vercel permite promover un despliegue anterior inmediatamente.
- **Extensión:** la versión publicada en Chrome Web Store se puede revertir o publicar una corrección; los usuarios actualizan en horas/días, por lo que hay que ser compatible con el esquema durante la transición.

## Docker local sin Docker Desktop

Instalado el 2026-12-30 en el equipo de Miguel (`DEC-022`). Vale para cualquier proyecto, no solo para Nylo.

| Pieza | Dónde |
|---|---|
| Motor, Compose y Buildx | Paquetes `docker.io`, `docker-compose-v2` y `docker-buildx` de Ubuntu 24.04 (WSL) |
| Arranque | `systemd=true` en `/etc/wsl.conf` (copia previa en `/etc/wsl.conf.bak-docker`); el motor se activa al usar el socket |
| Acceso desde Windows | `/etc/systemd/system/docker.socket.d/windows.conf` (`127.0.0.1:2375`) y la variable de usuario `DOCKER_HOST` |
| Red de WSL | `networkingMode=mirrored` en `%USERPROFILE%\.wslconfig`; sin él, `run` y `exec` desde Windows no muestran salida |
| Encender y apagar | `docker-up.cmd` y `docker-down.cmd` en `%USERPROFILE%\.local\bin` |

- El cliente `docker` de Windows sigue siendo el que instaló Docker Desktop. Si se desinstala, hace falta instalar el cliente aparte.
- Las imágenes y los volúmenes de Docker Desktop no pasan al motor nuevo.
- Para volver a Docker Desktop: borrar `DOCKER_HOST` y `.wslconfig`, y ejecutar `wsl --shutdown`.
