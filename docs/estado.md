# Estado del proyecto

> Foto del presente. Se reescribe; no acumula historial. Fecha: 2026-12-30.

## Fase actual

**Fundaciones documentales completadas; T-000, T-001 y T-003 aprobadas; T-002 bloqueada porque falta un motor de Docker sin Docker Desktop.** El repositorio contiene la documentación técnica derivada del PDF fuente, el árbol de directorios del MVP, la migración inicial de Supabase, los diccionarios i18n base y la ficha de verificación documental. `main` y `dev` están publicadas en `origin` (`git@github.com:MiguelT18/nylo.git`), con hooks y CI. Existe `package.json` raíz con workspaces y un scaffold Vite + React + TypeScript del panel y del popup de la extensión; hay lint, pruebas y versión `0.1.0` (sin publicar ni etiquetar). Aún no hay funcionalidades de producto.

## Fuente de verdad

- [`docs/fuente/Documentación Técnica y Plan de Ejecución - Extensión Monitor E-com B2B.pdf`](fuente/Documentación%20Técnica%20y%20Plan%20de%20Ejecución%20-%20Extensión%20Monitor%20E-com%20B2B.pdf) (solo lectura).
- Requisitos del MVP: [`docs/02-requisitos.md`](02-requisitos.md).
- Estado de tareas: [`docs/tablero.md`](tablero.md).
- Mapa de documentación: [`docs/README.md`](README.md).

## Qué existe

| Área | Estado |
|---|---|
| Documentación (`docs/01`–`13`, ADRs, trazabilidad, proceso) | Completa para el MVP |
| Árbol de directorios (`extension/`, `dashboard/`, `packages/shared/`, `supabase/`, `scripts/`, `.github/`) | Creado con READMEs de módulo y `.gitkeep` |
| Esquema SQL y RLS (`supabase/migrations/0001` a `0003`) | Probado con PGlite (`npm test`) y en Supabase local (`npm run test:db`) |
| Diccionarios i18n `es`/`en` en extensión y panel | Creados (65 claves, paridad verificada) |
| Script de verificación documental (`scripts/verify-docs.py`) | Creado y ejecutado |
| Repositorio Git (`.git`, `main`, `dev`) | Publicado en `origin`; hooks en `.githooks/`, hook Stop en `.claude/settings.json` y CI en `.github/workflows/ci.yml` |
| `package.json` raíz, workspaces y scaffold Vite/TypeScript | Creado: scripts `dev`, `dev:extension`, `build`, `typecheck`, `test` (Vitest) y `lint` (oxlint); panel en `:5180` y popup en `:5181` |
| Dominio compartido (`packages/shared`) | Precios, alertas, planes y Shopify con pruebas (T-003); la aplicación aún no lo usa |
| Código de aplicación (extensión, panel, funciones) | Placeholder visual mínimo con el logo, el favicon y los iconos de la extensión ([marca](13-identidad-y-go-to-market.md#logo)); funcionalidades pendientes (Semanas 1–2) |

## Siguiente paso

1. Miguel decide si se instala Docker Engine en Ubuntu (WSL) para terminar la revisión de **T-002** ([`docs/tablero.md`](tablero.md)).
2. Después T-004 (extensión base con inicio de sesión).

## Pendientes

- Publicar `v0.1.0` cuando Miguel autorice pasar a `main`.
- Implementar extensión, motor de revisión, alertas, panel y webhook MoR (T-004–T-008).
- Validación con 10 tiendas Shopify y 5 no Shopify; envío a Chrome Web Store (T-009).
- Definir el alcance de «múltiples alertas» y «3 usuarios» para `AGENCY` (ver [`decisiones.md`](decisiones.md)).

## Decisiones recientes

- **DEC-001:** stack TypeScript + React + Vite (MV3), Supabase, Edge Functions/Cloudflare Workers, Telegram + Resend, Vercel, MoR (según PDF).
- **DEC-002:** el PDF fuente se conserva en `docs/fuente/` y es la referencia de solo lectura.
- **DEC-003:** `Nylo` es el nombre de trabajo; las alternativas del PDF quedan en [`13-identidad-y-go-to-market.md`](13-identidad-y-go-to-market.md).

Detalle en [`docs/decisiones.md`](decisiones.md).

## Riesgos y supuestos

- Selectores CSS frágiles y bloqueo de `.json` en Shopify: cubiertos por fallback y estado `ERROR`, pendientes de validar con tiendas reales.
- `AGENCY` multi-usuario requiere `workspace_members`; no bloquea el MVP de un usuario, sí su venta como multi-usuario (supuesto).
- El MoR aún no está elegido; la interfaz de webhook es agnóstica (`MOR_PROVIDER`).
- Costo casi cero asumido en capas gratuitas de Supabase/Vercel/Resend durante la validación (supuesto de RNF-04).

## Comandos y comprobaciones disponibles

Desde la raíz:

```sh
npm install
npm run dev            # panel Vite en http://localhost:5180
npm run dev:extension  # vista previa web del popup en http://localhost:5181
npm test               # vitest
npm run test:db        # migraciones en Supabase local (ver supabase/README.md)
npm run lint           # oxlint
npm run typecheck      # TypeScript estricto en los tres workspaces y en scripts/
npm run build          # shared + panel + extensión; salidas en dashboard/dist y extension/dist
python scripts/verify-docs.py
```

Los puertos `5180` y `5181` se eligieron para no chocar con otros proyectos Vite locales.

Para probar la extensión como extensión: `npm run build` y cargar `extension/dist` en Chrome, Brave u Opera. `npm run dev:extension` solo sirve el popup como vista previa web.

Resultado de la última ejecución (2026-12-30): `npm install`, `npm test` (169 pruebas), `npm run lint`, `npm run typecheck` y `npm run build` pasan; ambos servidores de desarrollo responden `200` y renderizan el placeholder en Edge headless (360 px y 1280 px, claro y oscuro); `python scripts/verify-docs.py` pasa.

## Lo que no se pudo probar

- La revisión de T-002 en Supabase local, incluida la migración `0003`.
- Registro real con Google o Magic Link y acceso por la API: en local solo se arranca la base de datos (T-004).
- Carga de `extension/dist` en Chrome, Brave u Opera (en la revisión cargó en Edge headless).
- Flujos reales de producto (auth, monitores, alertas, panel y cobros).
