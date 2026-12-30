# Tablero Kanban

> Única fuente del estado de las tareas. Columnas: **Por hacer**, **En curso** (fecha y agente), **En revisión** (resumen, commits, comandos), **Bloqueado** (motivo y qué falta), **Hecho** (fecha y quién revisó). La revisión nunca la hace la misma sesión que implementó.

## Sprint activo

**Sprint 0 — Fundaciones documentales y esqueleto**
**Objetivo:** dejar la especificación completa, el árbol de directorios, la migración base de Supabase y los diccionarios i18n listos para iniciar la construcción.
**Fechas:** 2026-12-30 en adelante.

## Por hacer

| ID | Tarea | RF/RNF | Dependencias |
|---|---|---|---|
| T-000 | Documentación técnica, árbol y migración inicial: aplicar los cambios de la revisión (abajo) | RF-05, RF-06, RNF-02 | Decisiones de Miguel en los puntos 5 y 6 |
| T-002 | Supabase local: `supabase init`, `supabase start`, aplicar `0001_init.sql`, pruebas de trigger `handle_new_user`, cuotas y RLS | RF-01, RF-06 | T-001 |
| T-003 | Dominio compartido: `packages/shared` con normalización de precios, reglas de alerta, límites de plan, Shopify y pruebas T-PRICE/T-ALERT | RF-02, RF-05, RF-06 | T-001 |
| T-004 | Extensión base: popup React + TS, cliente Supabase, Google OAuth y Magic Link | RF-01, RNF-01, RNF-03 | T-001, T-002 |
| T-005 | Alta de monitor: detección Shopify (`/products/[handle].json`) + selector visual y extracción inicial | RF-02, RF-03 | T-004, T-003 |
| T-006 | Motor de revisión (`check-monitors`) + alertas Telegram/Resend + «Última revisión» y «Revisar ahora» | RF-04, RF-05, RNF-02, RNF-04 | T-002, T-003, T-004 |
| T-007 | Panel web en Vercel: login, monitores, historial, gráfica simple y exportación CSV; i18n completo | RF-04, RF-05, RNF-03 | T-002, T-003, T-004 |
| T-008 | Cobros MoR: checkout, webhook idempotente y cambio de `plan_tier` | RF-06 | T-002, T-007 |
| T-009 | Pruebas con 10 tiendas Shopify + 5 no Shopify, capturas, política de privacidad y envío a Chrome Web Store | RNF-01, RF-02, RF-03 | T-005, T-006, T-007 |
| T-010 | Contenido y lanzamiento: clip de 15 s, demo de 20 s, videos Días 12–14, página de instalación | Meta de validación | T-006, T-009 |

### Cambios pedidos en T-000

- **Revisión:** 2026-12-30, sesión Claude Code (implementó T-001, no T-000). Primera devolución.
- **Implementación original:** sesión opencode; commits `096b046`, `27d94b0`, `4e503f7` y `3d9bfd4`.
- **Correcto:** `verify-docs.py` pasa; requisitos, planes, procesos, casos borde y plan coinciden con el PDF; la migración se aplica y bloquea el 4.º monitor `FREE`, la frecuencia de 6 h, el cambio de `plan_tier`, la lectura entre usuarios, la escritura en `history` y el webhook repetido.
- **Cómo se comprobó:** migración ejecutada en PGlite (Postgres temporal, con `auth` simulado). Los puntos 1 a 3 se reprodujeron; del 4 al 8 salen de leer el SQL y los documentos.

Cambios en la migración (`0001_init.sql` aún no se ha aplicado en ningún entorno del proyecto):

1. **Bajar de plan bloquea el motor.** El trigger valida cada `UPDATE`: tras pasar de `PRO` a `FREE`, un monitor de 6 h rechaza guardar la lectura, marcar `ERROR` y pausar. Con más activos que el límite pasa lo mismo al guardar la lectura. Validar solo al crear, activar o cambiar la frecuencia, y aplicar la política de `docs/08`.
2. **Un usuario `FREE` puede saltarse las 24 h.** Puede poner `last_checked_at` a `NULL` y forzar una revisión cada hora. Limitar las columnas que escribe `authenticated` (también `last_value`).
3. **`email` y `telegram_chat_id` son editables sin verificar.** Un usuario puede poner el correo de otra persona, lo que impide que esta se registre y le desvía alertas, o un chat ajeno. Sincronizar el correo desde Auth y escribir el chat solo desde el servidor.
4. **La cuota no resiste altas simultáneas.** El conteo no bloquea nada, así que dos inserciones a la vez pueden superar el límite. Bloquear la fila del usuario antes de contar.

Contradicciones en los documentos:

5. **`1.299 €`** (`docs/06`): la regla 4 da `1.299` y la tabla de ejemplos, `1299`; `1.299.000` daría `1299.000`. Fijar la regla y añadir los casos a T-PRICE. **Decide Miguel**, porque se aparta del pseudocódigo del PDF.
6. **Recuperación de `ERROR`** (`docs/05`, `docs/07`): se prometen reintentos en ejecuciones posteriores, pero el cron solo toma monitores `ACTIVE`; un fallo puntual de red lo detendría hasta que el usuario actúe. **Decide Miguel** si se reintentan.
7. **Webhook del MoR:** ADR 0005 exige registrar el evento y cambiar el plan en una transacción, pero `supabase/functions/README.md` los hace en llamadas separadas: si falla la segunda, el reintento se ignora y el cliente paga sin recibir su plan. Definir una sola RPC.
8. **Historial inicial:** el diagrama P1 de `docs/03` lo inserta desde el popup, y RLS lo prohíbe. Definir la RPC o función de alta.

Por comprobar en T-003 y T-005: si `/products/[handle].json` incluye `variants[].available`. No se pudo verificar porque las 5 tiendas probadas no devolvieron JSON (4 por límite de peticiones). Además, un monitor Shopify guarda `css_selector = null`, así que hoy el respaldo del caso borde 1 no tendría selector que usar.

## En curso

Ninguna tarea actualmente en curso.

## En revisión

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
- **Revisor:** pendiente (otra sesión).

## Bloqueado

Ninguna tarea bloqueada.

## Hecho

Ninguna tarea revisada todavía.
