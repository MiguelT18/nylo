# supabase — Backend, esquema y Edge Functions

Contiene todo lo que se despliega en Supabase: migraciones SQL, políticas RLS, triggers, Edge Functions del motor de revisión y del webhook de cobros, y pruebas de backend.

## Estructura

```text
supabase/
├── README.md
├── config.jsonc                 # configuración del entorno local
├── migrations/
│   ├── 0001_init.sql             # enums, tablas, índices, triggers, RLS
│   ├── 0002_harden_quotas_and_permissions.sql  # cuotas, permisos, reintentos, RPC
│   ├── 0003_tune_policies_and_functions.sql    # RLS más rápida y search_path fijo
│   ├── 0004_waitlist.sql         # lista de espera de la landing
│   ├── 0005_limit_waitlist_signups.sql         # límite de altas por red
│   ├── 0006_report_repeated_signup.sql         # avisa de un correo repetido
│   ├── 0007_limit_free_history.sql            # historial de 30 días en FREE
│   ├── 0008_add_monitor_photo.sql             # foto del producto
│   ├── 0009_visual_selector.sql               # volver a elegir el dato, sin duplicados
│   └── 0010_review_engine.sql                 # reparto y guardado de las revisiones
├── functions/
│   ├── README.md
│   ├── check-monitors/           # cron horario: P2 + P3
│   ├── mor-webhook/              # webhook MoR idempotente
│   └── _shared/
│       ├── alerts/               # mensajes, Telegram y Resend
│       ├── i18n/                 # textos de los avisos
│       ├── shopify/              # pendiente (T-005)
│       └── store/                # abrir y leer la página de una tienda
└── tests/
```

## Esquema (`migrations/0001_init.sql`)

- Enums: `plan_tier`, `alert_rule`, `monitor_status`.
- Tablas: `users`, `monitors`, `history`, `webhook_events`.
- Índices: `monitors_user_id_status_idx`, `monitors_due_idx`, `history_monitor_recorded_idx`, `history_recorded_at_idx`.
- Triggers:
  - `on_auth_user_created` → crea fila en `public.users` al registrarse en Auth.
  - `monitors_enforce_plan_limits` → aplica máximo de monitores activos y frecuencia mínima por plan.
  - `users_set_updated_at`, `monitors_set_updated_at`.
- RLS activa en todas las tablas; el cliente autenticado solo accede a lo propio.
- `webhook_events` solo accesible por `service_role`; la RPC `apply_subscription_event` aplica cada evento una vez.
- `0002` valida cuotas solo al crear, activar o cambiar la frecuencia, añade reintentos y crea la RPC `create_monitor`, única vía de alta.

Ver el diccionario completo en [Modelo de datos](../docs/04-modelo-de-datos.md).

## Puesta en marcha local

La CLI se instala con `pnpm install`. Se arranca solo la base de datos.

**Docker solo desde la terminal, nunca Docker Desktop** (`DEC-022`): no ejecutes `docker desktop start` ni abras su aplicación. El motor es Docker Engine en Ubuntu (WSL). `docker-up` lo enciende y `docker-down` lo apaga (están en `%USERPROFILE%\.local\bin`; en Git Bash, `cmd.exe //c docker-up.cmd`). Escucha solo en `127.0.0.1:2375`, sin contraseña: **nunca lo abras a la red**. Los programas lo encuentran con `DOCKER_HOST=tcp://127.0.0.1:2375`; una terminal abierta antes de la instalación necesita definirla. Un volumen con ruta `C:\` no funciona: usa `wsl docker compose` desde la carpeta del proyecto. La instalación está en [`docs/12`](../docs/12-despliegue-y-operacion.md#docker-local-sin-docker-desktop).

```sh
docker-up              # enciende Docker Engine
pnpm supabase db start  # solo Postgres; crea la base y aplica las migraciones
pnpm test:db        # la suite de migraciones en Supabase real; borra los usuarios locales
pnpm supabase db reset  # recrea la base desde cero
pnpm supabase stop
docker-down            # salvo que haya otros contenedores en uso
```

La base queda en `127.0.0.1:54322`. La primera vez se descargan varias imágenes: además de Postgres, la CLI usa un momento las de Auth, Storage y Realtime para crear sus esquemas, pero no las deja en marcha.

### Probar el inicio de sesión

Además de la base hacen falta Auth, la API (PostgREST), Kong y Mailpit, aprobados por Miguel el 2026-12-31 solo para probar. Los servicios escuchan en todas las redes del equipo mientras están encendidos: apágalos al terminar.

```sh
docker-up
wsl bash scripts/auth-local.sh start
wsl bash scripts/auth-local.sh stop
docker-down
```

- API: `http://127.0.0.1:54321`. Compila la extensión con `VITE_SUPABASE_URL` a esa dirección y `VITE_SUPABASE_ANON_KEY` con la clave «Publishable» que muestra el script.
- Correos: `http://127.0.0.1:54324`. No sale ninguno del equipo.
- `pnpm supabase start` desde Windows falla: la plantilla del correo se monta como volumen y el motor no admite rutas `C:\`.

### Datos de ejemplo para el panel

Con los servicios encendidos, entra una vez en el panel con un correo de prueba y ejecuta `node scripts/seed-example.ts ana@ejemplo.test PRO`. Crea ocho productos rotulados «Ejemplo» que cubren todos los estados. La dirección es fija y local: no puede escribir en producción.

En un proyecto remoto:

```text
supabase link --project-ref <PROJECT_REF>
supabase db push
```

## Auth

- Habilitar **Google OAuth** y **Email OTP (Magic Link)**; deshabilitar contraseñas.
- Configurar URLs de redirección del panel y de la extensión ([detalle](../docs/12-despliegue-y-operacion.md#1-supabase)).
- `templates/magic-link.html` es el correo de acceso, en español o inglés según `language` en los datos del usuario.
- El trigger `handle_new_user` crea `public.users` con `language` tomado de `raw_user_meta_data.language` (`es` por defecto).

## Secretos de Edge Functions

Configurar con `supabase secrets set`:

- `CRON_SECRET`
- `TELEGRAM_BOT_TOKEN`
- `RESEND_API_KEY`, `ALERT_EMAIL_FROM`
- `MOR_PROVIDER`, `MOR_WEBHOOK_SECRET`
- `REVIEW_BATCH_SIZE`, `FETCH_TIMEOUT_MS`, `DASHBOARD_URL`

`SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` están disponibles en las Edge Functions; nunca se exponen al cliente. Ver `.env.example` y [Despliegue y operación](../docs/12-despliegue-y-operacion.md#2-secretos-de-edge-functions).

## Reglas

- Migraciones siempre hacia adelante; probar en local/staging antes de producción.
- Las Edge Functions del motor y webhook usan `service_role`; el resto del sistema usa RLS.
- No registrar tokens ni emails completos en logs.
- Cualquier cambio de límites de plan debe actualizar a la vez `packages/shared/src/plans` y el trigger SQL.

## Pruebas

- `supabase/tests/`: RLS (usuario A no ve datos de B), cuotas, trigger de alta, reintentos e idempotencia de eventos con Vitest, en PGlite (`pnpm test`) y en Supabase local (`pnpm test:db`), donde se añaden dos altas simultáneas y el alta con el rol de Auth. Pendiente: procesos P1/P2/P3 con tiendas simuladas.
- Ver [Pruebas y validación](../docs/11-pruebas-y-validacion.md).
