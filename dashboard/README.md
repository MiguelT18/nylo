# dashboard — Panel web (Vercel)

Aplicación web React + TypeScript + Vite desplegada en **Vercel**. Ofrece la gestión de monitores desde escritorio, historial, gráficas simples, exportación CSV y estado de suscripción.

## Responsabilidades

- Login con Supabase Auth (Google OAuth y Magic Link) — RF-01.
- Listar y gestionar monitores (pausar, reanudar, eliminar, editar frecuencia, «Revisar ahora») — RF-04.
- Historial por monitor con gráfica simple — RF-05.
- Exportación CSV para planes `PRO` y `AGENCY` — planes.
- Mostrar estado y última revisión (`ACTIVE`/`PAUSED`/`ERROR`, `last_checked_at`) — RNF-02.
- Selector de idioma `es`/`en` — RNF-03.
- Enlace al portal de facturación del Merchant of Record.

## Estructura

```text
dashboard/
├── README.md
├── public/                       # favicon, iconos de app e imagen para compartir
├── src/
│   ├── assets/logos/             # logos e iconos de marca en SVG
│   ├── pages/                    # Panel (carga), MonitorList (Novedades), Products, MonitorDetail
│   ├── components/
│   ├── dev/                      # productos «Ejemplo»; no entran en la compilación
│   ├── i18n/                     # es.json / en.json
│   └── lib/                      # cliente Supabase, helpers CSV/fechas
└── tests/
```

## Archivos previstos (Días 8–9)

| Archivo | Propósito |
|---|---|
| `src/pages/Access.tsx` | Entrada con enlace mágico y con Google, si está activado (hecha) |
| `src/pages/Settings.tsx` | La cuenta: plan, tema, idioma y salida; Telegram y suscripción llegarán aquí |

## Configuración

- `package.json` con React, TypeScript y Vite; scripts `dev`, `build`, `preview` y `typecheck`.
- `vite.config.ts` sirve el panel en el puerto `5180` y genera `dist/`; `pnpm dev` desde la raíz lo levanta en `http://localhost:5180`.
- Variables en Vercel: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_GOOGLE_SIGN_IN`, `VITE_DASHBOARD_URL`, `VITE_APP_NAME` (ver `.env.example` raíz).
- `service_role` nunca se configura aquí.
- Build Vite a `dist/`; framework preset Vite en Vercel.

## Qué hay en `src/lib/`

| Archivo | Propósito |
|---|---|
| `auth.ts`, `supabase.ts`, `storage.ts` | Sesión con [`packages/session`](../packages/session/README.md); el enlace vuelve a `/auth/callback` |
| `start.ts` | Con qué se abre el panel: la sesión guardada, la del enlace del correo o ninguna |
| `monitors.ts` | Lee monitores y, con la RPC `monitor_history`, el historial que permite el plan |
| `problem.ts` | Distingue sesión caducada, sin conexión y otro fallo |
| `series.ts` | Tramos de la línea, cambios y grupos de la lista; la línea se corta donde no se sabe el valor |
| `csv.ts` | CSV con el valor leído y el texto de la tienda; neutraliza fórmulas |
| `format.ts`, `route.ts` | Importes, «hace 5 min» y direcciones del panel |

## Reglas de implementación

- RLS protege todas las consultas; no confiar en filtros solo de UI.
- La exportación CSV solo se muestra/habilita si `plan_tier` es `PRO` o `AGENCY` y el backend lo permite.
- Fechas y relativos con `Intl.DateTimeFormat` / `Intl.RelativeTimeFormat`.
- En `FREE` el historial son 30 días y lo limita la base, no el panel (`DEC-042`).
- `pnpm dev` sin variables de Supabase muestra el panel con productos de ejemplo y una barra para cambiar de plan, idioma y tema o ver los esqueletos de carga y los estados de la entrada. Solo existe en desarrollo.
- Todos los textos salen de `src/i18n/{es,en}.json`.

## Pruebas

- Unitarias de componentes, CSV y fechas.
- Paridad de claves `es.json` / `en.json`.
- Integración con Supabase local/emulador para RLS y login.

## Referencias

- [Arquitectura](../docs/03-arquitectura.md)
- [Planes y cuotas](../docs/08-planes-y-cuotas.md)
- [i18n](../docs/09-internacionalizacion.md)
- [Despliegue](../docs/12-despliegue-y-operacion.md)
