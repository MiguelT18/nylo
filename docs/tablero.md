# Tablero Kanban

> Única fuente del estado de las tareas. Columnas: **Por hacer**, **En curso** (fecha y agente), **En revisión** (resumen, commits, comandos), **Bloqueado** (motivo y qué falta), **Hecho** (fecha y quién revisó). La revisión nunca la hace la misma sesión que implementó.

## Sprint activo

**Sprint 0 — Fundaciones documentales y esqueleto**
**Objetivo:** dejar la especificación completa, el árbol de directorios, la migración base de Supabase y los diccionarios i18n listos para iniciar la construcción.
**Fechas:** 2026-12-30 en adelante.

## Por hacer

| ID | Tarea | RF/RNF | Dependencias |
|---|---|---|---|
| T-002 | Supabase local: `supabase init`, `supabase start`, aplicar `0001_init.sql`, pruebas de trigger `handle_new_user`, cuotas y RLS | RF-01, RF-06 | T-001 |
| T-003 | Dominio compartido: `packages/shared` con normalización de precios, reglas de alerta, límites de plan, Shopify y pruebas T-PRICE/T-ALERT | RF-02, RF-05, RF-06 | T-001 |
| T-004 | Extensión base: popup React + TS, cliente Supabase, Google OAuth y Magic Link | RF-01, RNF-01, RNF-03 | T-001, T-002 |
| T-005 | Alta de monitor: detección Shopify (`/products/[handle].json`) + selector visual y extracción inicial | RF-02, RF-03 | T-004, T-003 |
| T-006 | Motor de revisión (`check-monitors`) + alertas Telegram/Resend + «Última revisión» y «Revisar ahora» | RF-04, RF-05, RNF-02, RNF-04 | T-002, T-003, T-004 |
| T-007 | Panel web en Vercel: login, monitores, historial, gráfica simple y exportación CSV; i18n completo | RF-04, RF-05, RNF-03 | T-002, T-003, T-004 |
| T-008 | Cobros MoR: checkout, webhook idempotente y cambio de `plan_tier` | RF-06 | T-002, T-007 |
| T-009 | Pruebas con 10 tiendas Shopify + 5 no Shopify, capturas, política de privacidad y envío a Chrome Web Store | RNF-01, RF-02, RF-03 | T-005, T-006, T-007 |
| T-010 | Contenido y lanzamiento: clip de 15 s, demo de 20 s, videos Días 12–14, página de instalación | Meta de validación | T-006, T-009 |

## En curso

Ninguna tarea actualmente en curso.

## En revisión

### T-000 — Documentación técnica y árbol de directorios

- **Fecha de paso a revisión:** 2026-12-30
- **Agente:** sesión opencode (implementación; pendiente de revisión por otra sesión)
- **Qué se hizo:**
  - Documento fuente movido de la raíz a `docs/fuente/Documentación Técnica y Plan de Ejecución - Extensión Monitor E-com B2B.pdf` y enlaces actualizados en `README.md` y `docs/README.md`.
  - Documentación completa: `docs/01`–`docs/13`, `docs/trazabilidad.md`, `docs/decisiones.md`, `docs/ideas-y-propuestas.md`, `docs/estado.md`, `docs/tablero.md` y ADRs `0001`–`0005`.
  - Árbol de directorios: `extension/`, `dashboard/`, `packages/shared/`, `supabase/`, `scripts/`, `.github/workflows/` con `.gitkeep` y READMEs de módulo.
  - Artefactos base: `supabase/migrations/0001_init.sql` (enums, tablas, índices, triggers de alta y cuotas, RLS, `claim_webhook_event`), diccionarios `es.json`/`en.json` (65 claves) en extensión y panel, `.env.example`, `.gitignore`, `scripts/verify-docs.py`.
- **Commits:** publicados en `origin/dev` (ver `git log`): `docs(especificacion)`, `feat(supabase)`, `chore(shared)` y `docs(contexto)`.
- **Comandos para comprobarlo:**

  ```powershell
  python scripts/verify-docs.py
  ```

- **Resultados obtenidos (2026-12-30):** `ALL CHECKS PASSED` — i18n extensión 65 claves con paridad `es`/`en`; i18n panel 65 claves con paridad `es`/`en`; 31 archivos Markdown sin enlaces locales rotos; migración SQL con tablas/funciones clave; PDF fuente presente en `docs/fuente/`.
- **Criterios de aceptación:** los documentos solicitados existen y son coherentes con el PDF; el PDF está en `docs/fuente/`; el árbol refleja la arquitectura; la migración no contradice el modelo de datos; i18n tiene las mismas claves en ambos idiomas.
- **Revisor:** pendiente (otra sesión distinta a la implementadora). Al aprobar, mover a **Hecho**.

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
