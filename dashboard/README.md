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
│   ├── pages/                    # Login, Monitores, Historial, Configuración
│   ├── components/
│   ├── i18n/                     # es.json / en.json
│   └── lib/                      # cliente Supabase, helpers CSV/fechas
└── tests/
```

## Archivos previstos (Días 8–9)

| Archivo | Propósito |
|---|---|
| `src/pages/Login.tsx` | Google OAuth y Magic Link |
| `src/pages/Monitors.tsx` | Lista y acciones sobre monitores |
| `src/pages/History.tsx` | Historial, gráfica simple y exportación CSV |
| `src/pages/Settings.tsx` | Idioma, Telegram, suscripción |
| `src/lib/supabase.ts` | Cliente Supabase con clave anónima |
| `src/lib/csv.ts` | Generación y descarga de CSV |
| `src/i18n/index.ts` | Helper de traducción |

## Configuración

- `package.json` con React, TypeScript y Vite; scripts `dev`, `build`, `preview` y `typecheck`.
- `vite.config.ts` sirve el panel en el puerto `5180` y genera `dist/`; `pnpm dev` desde la raíz lo levanta en `http://localhost:5180`.
- Variables en Vercel: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DASHBOARD_URL`, `VITE_APP_NAME` (ver `.env.example` raíz).
- `service_role` nunca se configura aquí.
- Build Vite a `dist/`; framework preset Vite en Vercel.

## Qué hay en `src/lib/`

| Archivo | Propósito |
|---|---|
| `auth.ts`, `supabase.ts`, `storage.ts` | Sesión con [`packages/session`](../packages/session/README.md); el enlace vuelve a `/auth/callback` |
| `monitors.ts` | Lee monitores e historial, por páginas, con RLS |
| `problem.ts` | Distingue sesión caducada, sin conexión y otro fallo |
| `series.ts` | Puntos de la gráfica; se corta donde no se sabe el precio |
| `csv.ts` | CSV con el valor leído y el texto de la tienda; neutraliza fórmulas |
| `format.ts`, `route.ts` | Importes, «hace 5 min» y direcciones del panel |

## Reglas de implementación

- RLS protege todas las consultas; no confiar en filtros solo de UI.
- La exportación CSV solo se muestra/habilita si `plan_tier` es `PRO` o `AGENCY` y el backend lo permite.
- Fechas y relativos con `Intl.DateTimeFormat` / `Intl.RelativeTimeFormat`.
- No mostrar el historial completo como «completo» si el plan es `FREE` (según política de retención/plan).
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
