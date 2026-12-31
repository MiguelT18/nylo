# extension — Extensión Chrome/Brave/Opera (Manifest V3)

Extensión de navegador construida con **React + TypeScript + Vite** en Manifest V3. Es el frontend principal del producto: popup, selector visual y comunicación con Supabase.

## Responsabilidades

- Login con Magic Link; Google OAuth llega en T-012 (RF-01).
- Alta de monitores: detección Shopify o selector visual (RF-02, RF-03).
- Lista y gestión de monitores: pausar, reanudar, eliminar, editar frecuencia, «Revisar ahora» (RF-04).
- Mostrar estado (`ACTIVE`/`PAUSED`/`ERROR`) y `last_checked_at` (RNF-02).
- i18n `es`/`en` por diccionarios JSON (RNF-03).
- Respetar cuotas de plan en UI (RF-06), con validación definitiva en servidor.

## Estructura

```text
extension/
├── README.md
├── index.html                    # popup
├── auth.html                     # vuelta del enlace del correo
├── public/
│   └── icons/                    # iconos de la extensión (16, 32, 48 y 128 px)
├── src/
│   ├── assets/logos/             # logos e iconos de marca en SVG
│   ├── auth/                     # canjea el enlace y confirma el acceso
│   ├── popup/                    # UI React del popup
│   │   └── components/
│   ├── content/                  # Content Script: selector visual + extracción DOM
│   ├── background/               # Service Worker: sesión, mensajería, alarmas
│   ├── i18n/                     # es.json / en.json
│   └── lib/                      # cliente Supabase, almacenamiento, mensajería
└── tests/                        # pruebas unitarias/E2E
```

## Archivos previstos

| Archivo | Propósito |
|---|---|
| `src/popup/components/MonitorList.tsx` | Lista con estado, última revisión y acciones |
| `src/popup/components/AddMonitorForm.tsx` | URL, regla y frecuencia |
| `src/content/selector.ts` | Resaltado y captura de selector CSS único |
| `src/content/extractor.ts` | Lectura del valor según selector |
| `src/background/service-worker.ts` | Mensajería y coordinación |

## Configuración

- `package.json` con React, TypeScript, Vite y `@supabase/supabase-js`.
- `vite.config.ts` sirve el popup en el puerto `5181` y genera `dist/`. El build multi-entrada incluye el popup y `auth.html`; background y content se añadirán cuando existan.
- `public/manifest.json` es un Manifest V3 mínimo con el popup, los iconos y el permiso `storage`. Su `key` fija el identificador de la extensión en desarrollo, y `auth.html` es lo único accesible desde la web (`DEC-036`).
- `pnpm dev:extension` (desde la raíz) sirve una vista previa web en `http://localhost:5181`; para cargar la extensión, ejecuta `pnpm build` y carga `extension/dist` en Chrome, Brave u Opera.
- Variables de entorno públicas: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (ver `.env.example` raíz). Sin ellas, el popup avisa de que el acceso no está disponible. Para probar el acceso en local, ver [`supabase/README.md`](../supabase/README.md#probar-el-inicio-de-sesión).

## Manifest V3 (base)

- `manifest_version: 3`.
- `action.default_popup`: popup React.
- `background.service_worker` con `type: "module"`.
- `content_scripts` en `<all_urls>` para el selector visual (inyección bajo interacción del usuario).
- Permisos mínimos: `storage`, `activeTab`, `scripting`, `alarms`; `host_permissions: ["<all_urls>"]` para consultar tiendas.
- Sin scripts remotos; CSP de MV3.

## Reglas de implementación

- No llamar a Supabase con `service_role`; solo clave anónima + RLS.
- Los errores del backend (`PLAN_LIMIT_REACHED`, `PLAN_INTERVAL_NOT_ALLOWED`, etc.) se muestran con claves `errors.<CODE>`.
- El selector debe priorizar atributos estables (`id`, `data-*`, `name`) y evitar clases dinámicas.
- No guardar tokens en `localStorage` de la página; usar `chrome.storage.local`.
- Los textos visibles salen de `src/i18n/{es,en}.json`.

## Pruebas

- Unitarias de componentes, selector y formateo de fechas/relativas.
- Paridad de claves `es.json` / `en.json`.
- E2E manual/Playwright en Chrome, Brave y Opera (ver `docs/11-pruebas-y-validacion.md`).

## Referencias

- [Arquitectura](../docs/03-arquitectura.md)
- [Procesos P1/P2/P3](../docs/05-procesos-de-negocio.md)
- [Casos borde](../docs/07-casos-borde.md)
- [i18n](../docs/09-internacionalizacion.md)
- [Pruebas](../docs/11-pruebas-y-validacion.md)
