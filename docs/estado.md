# Estado del proyecto

> Foto del presente. Se reescribe; no acumula historial. Fecha: 2026-12-30.

## Fase actual

**Fundaciones documentales completadas; scaffold Vite mínimo listo.** El repositorio contiene la documentación técnica derivada del PDF fuente, el árbol de directorios del MVP, la migración inicial de Supabase, los diccionarios i18n base y la ficha de verificación documental. Git está inicializado en local (`main` y `dev`) con los cambios previos confirmados en `dev`, todavía **sin remoto ni hooks**. Existe `package.json` raíz con workspaces y un scaffold Vite + React + TypeScript del panel y del popup de la extensión; aún no hay funcionalidades de producto, pruebas, linters ni CI. Los archivos del scaffold están en el árbol de trabajo, pendientes de confirmar en T-001.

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
| Esquema SQL y RLS (`supabase/migrations/0001_init.sql`) | Creado; pendiente probar en Supabase local (T-002) |
| Diccionarios i18n `es`/`en` en extensión y panel | Creados (65 claves, paridad verificada) |
| Script de verificación documental (`scripts/verify-docs.py`) | Creado y ejecutado |
| Repositorio Git (`.git`, `main`, `dev`) | Inicializado en local; hooks y remoto pendientes (T-001) |
| `package.json` raíz, workspaces y scaffold Vite/TypeScript | Creado: scripts `dev`, `dev:extension`, `build` y `typecheck`; panel en `:5180` y popup en `:5181`; pendiente linters, pruebas, CI y versionado (T-001) |
| Código de aplicación (extensión, panel, funciones) | Placeholder visual mínimo; funcionalidades pendientes (Semanas 1–2) |

## Siguiente paso

1. Otra sesión revisa **T-000** en [`docs/tablero.md`](tablero.md) con `python scripts/verify-docs.py` y la lista de verificación.
2. Cuando Miguel cree el remoto, se configura `origin` y se hace `git push -u origin main` y `git push -u origin dev`.
3. Completar **T-001 (Infraestructura del repositorio)**: revisar y confirmar el scaffold Vite, hooks `.githooks/`, linters, Vitest, CI, versionado, `CHANGELOG.md` y scripts documentados.
4. Después T-002 (Supabase local + migración probada con RLS) y T-003 (`packages/shared` con pruebas).

## Pendientes

- Configurar el remoto `origin` y publicar `main` y `dev` (no existe remoto todavía; los commits locales ya están en `dev`).
- Cerrar T-001: confirmar el scaffold en Git, crear hooks, añadir linters, pruebas, CI, versión inicial y `CHANGELOG.md`.
- Probar la migración `0001_init.sql` contra Supabase local (T-002).
- Implementar y probar la lógica pura de dominio (T-003).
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
npm run typecheck      # TypeScript estricto en los tres workspaces
npm run build          # shared + panel + extensión; salidas en dashboard/dist y extension/dist
python scripts/verify-docs.py
```

Los puertos `5180` y `5181` se eligieron para no chocar con otros proyectos Vite locales. `npm test` y `npm run lint` todavía no existen (se añaden en T-001).

Para probar la extensión como extensión: `npm run build` y cargar `extension/dist` en Chrome, Brave u Opera. `npm run dev:extension` solo sirve el popup como vista previa web.

Resultado de la última ejecución (2026-12-30): `npm install`, `npm run typecheck` y `npm run build` pasan; ambos servidores de desarrollo responden `200` y renderizan el placeholder en Edge headless (360 px y 1280 px, claro y oscuro); `python scripts/verify-docs.py` pasa.

## Lo que no se pudo probar

- Migración SQL contra PostgreSQL/Supabase real (no hay Supabase CLI/proyecto local levantado).
- Carga de `extension/dist` como extensión desempaquetada en Chrome, Brave u Opera (solo se verificó el popup en vista previa web).
- Flujos reales de producto (auth, monitores, alertas, panel y cobros).
- `npm test` y `npm run lint` (aún no existen; T-001).
- Push a `origin/dev` (no hay remoto configurado; los commits locales están en `dev`).
