# Tablero Kanban

> Única fuente del estado de las tareas. Columnas: **Por hacer**, **En curso** (fecha y agente), **En revisión** (resumen, commits, comandos), **Bloqueado** (motivo y qué falta), **Hecho** (fecha y quién revisó). La revisión nunca la hace la misma sesión que implementó.

## Sprint activo

**Sprint 0 — Fundaciones documentales y esqueleto**
**Objetivo:** dejar la especificación completa, el árbol de directorios, la migración base de Supabase y los diccionarios i18n listos para iniciar la construcción.
**Fechas:** 2026-12-30 en adelante.

## Por hacer

| ID | Tarea | RF/RNF | Dependencias |
|---|---|---|---|
| T-000 | Documentación técnica, árbol y migración inicial: aplicar el cambio de la segunda revisión (abajo) | RF-05, RF-06, RNF-02 | — |
| T-001 | Infraestructura del repositorio: aplicar los cambios de la revisión (abajo) | RNF-01, RNF-04 | — |
| T-002 | Supabase local: `supabase init`, `supabase start`, aplicar `0001_init.sql`, y `0002_harden_quotas_and_permissions.sql`, repetir las pruebas en Supabase real y comprobar dos altas simultáneas al límite de cuota | RF-01, RF-06 | T-001 |
| T-003 | Dominio compartido: `packages/shared` con normalización de precios, reglas de alerta, límites de plan, Shopify y pruebas T-PRICE/T-ALERT | RF-02, RF-05, RF-06 | T-001 |
| T-004 | Extensión base: popup React + TS, cliente Supabase, Google OAuth y Magic Link | RF-01, RNF-01, RNF-03 | T-001, T-002 |
| T-005 | Alta de monitor: detección Shopify (`/products/[handle].json`) + selector visual y extracción inicial. Comprobar antes si ese JSON incluye `variants[].available` y resolver el respaldo del caso borde 1 (un monitor Shopify no tiene `css_selector`). Definir la RPC para reseleccionar el elemento | RF-02, RF-03 | T-004, T-003 |
| T-006 | Motor de revisión (`check-monitors`) + alertas Telegram/Resend + «Última revisión» y «Revisar ahora» | RF-04, RF-05, RNF-02, RNF-04 | T-002, T-003, T-004 |
| T-007 | Panel web en Vercel: login, monitores, historial, gráfica simple y exportación CSV; i18n completo | RF-04, RF-05, RNF-03 | T-002, T-003, T-004 |
| T-008 | Cobros MoR: checkout, webhook idempotente y cambio de `plan_tier` | RF-06 | T-002, T-007 |
| T-009 | Pruebas con 10 tiendas Shopify + 5 no Shopify, capturas, política de privacidad y envío a Chrome Web Store | RNF-01, RF-02, RF-03 | T-005, T-006, T-007 |
| T-010 | Contenido y lanzamiento: clip de 15 s, demo de 20 s, videos Días 12–14, página de instalación | Meta de validación | T-006, T-009 |

### Cambios pedidos en T-000

- **Revisión:** 2026-12-30, sesión Claude Code distinta de las que implementaron y corrigieron. **Segunda devolución:** a la tercera, la tarea se bloquea.
- **Correcto:** en un clon limpio pasan lint, tipos, 59 pruebas y build; `verify-docs.py` pasa; el SQL y los documentos recogen las ocho correcciones.

1. **La CI de `dev` está en rojo (commit `3d8dbfa`).** La prueba «al bajar de plan ajusta la frecuencia, pausa los más antiguos…» de `supabase/tests/migrations.test.ts` es inestable: espera que se pausen las dos primeras altas, pero PGlite guarda `created_at` en milisegundos y, si dos coinciden, decide el `id` aleatorio. Fijar en la prueba un `created_at` distinto para cada monitor y comprobar que la CI pasa.

Nota para T-006 (no bloquea): al recuperar un monitor en `ERROR` con el cupo lleno, la base responde `PLAN_LIMIT_REACHED`; el motor debe guardar la lectura con `status = 'PAUSED'`, como dice [`05`](05-procesos-de-negocio.md#p2--evaluación-periódica-y-disparo-de-alertas-cron). Añadir la prueba.

### Cambios pedidos en T-001

- **Revisión:** 2026-12-30, sesión Claude Code distinta de la que implementó. Primera devolución.
- **Correcto:** en un clon limpio pasan `npm ci`, lint, tipos, pruebas y build; los tres hooks bloquean lo que deben; panel y popup renderizan sin desbordes a 320 y 1280 px en claro y oscuro; `extension/dist` carga como extensión en Edge.

1. **El título pisa el lema en el panel de escritorio.** A 1280 px, la cola de la «y» de «Nylo» se monta sobre «precios» (`.wordmark` y `.masthead` en `dashboard/src/styles.css`). Separarlos y revisarlo renderizado.
2. **Los hooks no hacen nada en Node 24.0 y 24.1.** Los scripts dependen de `import.meta.main`, que llega en Node 24.2, y `package.json` admite `>=24`: un commit no válido pasaría sin aviso. Exigir `>=24.2` en `engines` y en el `README.md`.
3. **«Siguientes pasos» del `README.md`** solo menciona `0001_init.sql`; enlazar al tablero en vez de repetir la lista.

## En curso

Ninguna tarea actualmente en curso.

## En revisión

Ninguna tarea en revisión.

## Historial de entregas devueltas

### T-000 — Documentación técnica, árbol y migración inicial

- **Historial:** implementada por una sesión opencode; devuelta una vez el 2026-12-30 (8 cambios, detalle en el commit `66bea4a`); corregida el mismo día por la sesión Claude Code que la había revisado, a petición de Miguel.
- **Requisitos:** RF-05, RF-06, RNF-02.
- **Qué se corrigió:**
  1. Bajar de plan ya no bloquea el motor: la cuota se valida solo al crear, activar o cambiar la frecuencia, y los sobrantes se pausan.
  2. El cliente no puede escribir `last_checked_at`, `last_value` ni los reintentos.
  3. `email` se sincroniza desde Auth y `telegram_chat_id` lo escribe solo el servidor.
  4. El alta bloquea la fila del usuario antes de contar.
  5. `1.299 €` se lee como 1 299 y en español se muestra con espacio y coma: `1 299,50` (`DEC-020`).
  6. Tres reintentos automáticos en `ERROR` (`DEC-017`).
  7. Evento de pago y cambio de plan en una sola transacción (`DEC-018`).
  8. Monitor e historial inicial en una sola transacción (`DEC-018`).
- **Commits:** los originales `096b046`, `27d94b0`, `4e503f7`, `3d9bfd4` y `fix(supabase): corregir cuotas, permisos y cobros` (ver `git log`).
- **Comandos para comprobarlo:** `npm test` y `python scripts/verify-docs.py`.
- **Resultados obtenidos (2026-12-30):** 59 pruebas pasan, 24 de ellas sobre las migraciones en PGlite.
- **Sin probar:** el punto 4 con dos conexiones a la vez (PGlite solo admite una) y las migraciones en Supabase real; quedan en T-002.
- **Revisor:** devuelta el 2026-12-30 (segunda vez).

### T-001 — Infraestructura del repositorio

- **Fecha de paso a revisión:** 2026-12-30
- **Agente:** sesión Claude Code (implementación; pendiente de revisión por otra sesión). Se empezó antes de revisar T-000 a petición de Miguel.
- **Requisitos:** RNF-01, RNF-04.
- **Qué se hizo:**
  - Scaffold Vite, React y TypeScript con workspaces, y remoto `origin` con `main` y `dev`.
  - Hooks `commit-msg` y `pre-commit` en `.githooks/`, que `npm install` activa, y hook Stop de Claude Code.
  - Lint con oxlint (`DEC-015`), que rechaza `any` y textos visibles sin i18n en JSX.
  - Pruebas con Vitest: paridad i18n, versión frente a `CHANGELOG.md` y manifiesto, y lógica de los hooks.
  - CI en GitHub Actions; versión `0.1.0` en `package.json` y `CHANGELOG.md`, sin etiqueta hasta publicarla.
- **Commits:** en `origin/dev`, desde `build(repo): añadir scaffold Vite y React con workspaces` (ver `git log`).
- **Comandos para comprobarlo:**

  ```sh
  npm ci
  npm run lint && npm run typecheck && npm test && npm run build
  python scripts/verify-docs.py
  git config core.hooksPath   # .githooks
  ```

- **Resultados obtenidos (2026-12-30):** todo pasa en local (35 pruebas). Cada hook se probó con un caso válido y otro que debe bloquear.
- **Revisor:** devuelta el 2026-12-30 (primera vez).

## Bloqueado

Ninguna tarea bloqueada.

## Hecho

Ninguna tarea revisada todavía.
