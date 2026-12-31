# Estado del proyecto

> Foto del presente. Se reescribe; no acumula historial. Fecha: 2026-12-31.

## Fase actual

**Fundaciones documentales completadas; T-000 a T-003 aprobadas.** El repositorio contiene la documentación técnica derivada del PDF fuente, el árbol de directorios del MVP, la migración inicial de Supabase, los diccionarios i18n base y la ficha de verificación documental. `main` y `dev` están publicadas en `origin` (`git@github.com:MiguelT18/nylo.git`), con hooks y CI. Existe `package.json` raíz con workspaces y un scaffold Vite + React + TypeScript del panel y del popup de la extensión; hay lint, pruebas y versión `0.1.0` (sin publicar ni etiquetar). La landing de lista de espera está montada en `landing/` salvo el arte del Hero; no está publicada. Aún no hay funcionalidades de producto.

## Fuente de verdad

- [`docs/fuente/Documentación Técnica y Plan de Ejecución - Extensión Monitor E-com B2B.pdf`](fuente/Documentación%20Técnica%20y%20Plan%20de%20Ejecución%20-%20Extensión%20Monitor%20E-com%20B2B.pdf) (solo lectura).
- Requisitos del MVP: [`docs/02-requisitos.md`](02-requisitos.md).
- Estado de tareas: [`docs/tablero.md`](tablero.md).
- Mapa de documentación: [`docs/README.md`](README.md).

## Qué existe

| Área | Estado |
|---|---|
| Documentación (`docs/01`–`14`, ADRs, trazabilidad, proceso) | Completa para el MVP |
| Árbol de directorios (`extension/`, `dashboard/`, `packages/shared/`, `supabase/`, `scripts/`, `.github/`) | Creado con READMEs de módulo y `.gitkeep` |
| Esquema SQL y RLS (`supabase/migrations/0001` a `0004`) | Probado con PGlite (`ppnpm test`) y en Supabase local (`ppnpm test:db`) |
| Diccionarios i18n `es`/`en` en extensión y panel | Creados (65 claves, paridad verificada) |
| Script de verificación documental (`scripts/verify-docs.py`) | Creado y ejecutado |
| Repositorio Git (`.git`, `main`, `dev`) | Publicado en `origin`; hooks en `.githooks/`, hook Stop en `.claude/settings.json` y CI en `.github/workflows/ci.yml` |
| `package.json` raíz, workspaces y scaffold Vite/TypeScript | Creado: scripts `dev`, `dev:extension`, `build`, `typecheck`, `test` (Vitest) y `lint` (oxlint); panel en `:5180` y popup en `:5181` |
| Dominio compartido (`packages/shared`) | Precios, alertas, planes y Shopify con pruebas (T-003); la aplicación aún no lo usa |
| Landing (`landing/`, Astro) | Página `es`/`en`, formulario y lista de espera en la base; sin arte del Hero ni despliegue |
| Código de aplicación (extensión, panel, funciones) | Placeholder visual mínimo con el logo, el favicon y los iconos de la extensión ([marca](13-identidad-y-go-to-market.md#logo)); funcionalidades pendientes (Semanas 1–2) |

## Siguiente paso

1. Miguel elige el arte del Hero de la landing (T-011, bloqueada).
2. T-004 (extensión base con inicio de sesión).

## Pendientes

- Publicar `v0.1.0` cuando Miguel autorice pasar a `main`.
- Implementar extensión, motor de revisión, alertas, panel y webhook MoR (T-004–T-008).
- Landing: arte del Hero, texto de privacidad, correo y redes del pie, dominio y proyecto de Supabase de producción para publicarla (T-011).
- Validación con 10 tiendas Shopify y 5 no Shopify; envío a Chrome Web Store (T-009).
- Definir el alcance de «múltiples alertas» y «3 usuarios» para `AGENCY` (ver [`decisiones.md`](decisiones.md)).

## Decisiones recientes

- **DEC-001:** stack TypeScript + React + Vite (MV3), Supabase, Edge Functions/Cloudflare Workers, Telegram + Resend, Vercel, MoR (según PDF).
- **DEC-002:** el PDF fuente se conserva en `docs/fuente/` y es la referencia de solo lectura.
- **DEC-003:** `Nylo` es el nombre de trabajo; las alternativas del PDF quedan en [`13-identidad-y-go-to-market.md`](13-identidad-y-go-to-market.md).
- **DEC-027:** el repositorio usa pnpm.

Detalle en [`docs/decisiones.md`](decisiones.md).

## Riesgos y supuestos

- Selectores CSS frágiles y bloqueo de `.json` en Shopify: cubiertos por fallback y estado `ERROR`, pendientes de validar con tiendas reales.
- `AGENCY` multi-usuario requiere `workspace_members`; no bloquea el MVP de un usuario, sí su venta como multi-usuario (supuesto).
- La lista de espera no limita las altas por visitante: puede recibir registros basura.
- `pnpm audit` puede avisar de dependencias de Astro que procesan SVG al compilar; corregirlas hoy exige bajar Astro de versión (visto con `npm audit`, sin entradas de terceros).
- El MoR aún no está elegido; la interfaz de webhook es agnóstica (`MOR_PROVIDER`).
- Costo casi cero asumido en capas gratuitas de Supabase/Vercel/Resend durante la validación (supuesto de RNF-04).

## Comandos y comprobaciones disponibles

Desde la raíz:

```sh
pnpm install
pnpm dev                # panel Vite en http://localhost:5180
pnpm dev:extension  # vista previa web del popup en http://localhost:5181
pnpm dev:landing    # landing en Astro en http://localhost:5182
pnpm test               # vitest
ppnpm test:db        # migraciones en Supabase local (ver supabase/README.md)
pnpm lint               # oxlint
pnpm typecheck          # TypeScript estricto en los tres workspaces y en scripts/
pnpm build              # shared + panel + extensión; salidas en dashboard/dist y extension/dist
python scripts/verify-docs.py
```

Los puertos `5180` a `5182` se eligieron para no chocar con otros proyectos Vite locales.

Para probar la extensión como extensión: `pnpm build` y cargar `extension/dist` en Chrome, Brave u Opera. `pnpm dev:extension` solo sirve el popup como vista previa web.

Resultado de la última ejecución (2026-12-31): `pnpm test` (197 pruebas, 2 solo en Supabase real), `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test:db` (36) y `python scripts/verify-docs.py` pasan; la CI está en verde. La landing se vio en Edge headless a 320, 360, 390 y 1280 px, en claro y oscuro, con las respuestas de la base simuladas.

## Lo que no se pudo probar

- Registro real con Google o Magic Link y acceso por la API: en local solo se arranca la base de datos (T-004).
- Carga de `extension/dist` en Chrome, Brave u Opera (en la revisión cargó en Edge headless).
- Landing: envío contra la API real de Supabase (solo se arranca la base), lector de pantalla, teléfono real, navegador interno de TikTok, ampliación al 200 % y Lighthouse.
- Flujos reales de producto (auth, monitores, alertas, panel y cobros).
