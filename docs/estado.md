# Estado del proyecto

> Foto del presente. Se reescribe; no acumula historial. Fecha: 2026-12-30.

## Fase actual

**Fundaciones documentales completadas.** El repositorio contiene la documentación técnica derivada del PDF fuente, el árbol de directorios del MVP, la migración inicial de Supabase, los diccionarios i18n base y la ficha de verificación documental. Git está inicializado en local (`main` y `dev`) con los cambios confirmados en `dev`, todavía **sin remoto ni hooks**. No hay código de aplicación, `package.json` ni proyectos Vite inicializados.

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
| `package.json`, Vite, TypeScript, CI | Pendiente (T-001) |
| Código de aplicación (extensión, panel, funciones) | Pendiente (Semanas 1–2) |

## Siguiente paso

1. Otra sesión revisa **T-000** en [`docs/tablero.md`](tablero.md) con `python scripts/verify-docs.py` y la lista de verificación.
2. Cuando Miguel cree el remoto, se configura `origin` y se hace `git push -u origin main` y `git push -u origin dev`.
3. Completar **T-001 (Infraestructura del repositorio)**: hooks `.githooks/`, `package.json`, TypeScript/Vite, CI y scripts documentados.
4. Después T-002 (Supabase local + migración probada con RLS) y T-003 (`packages/shared` con pruebas).

## Pendientes

- Configurar el remoto `origin` y publicar `main` y `dev` (no existe remoto todavía; los commits locales ya están en `dev`).
- Crear y activar los hooks `.githooks/` en T-001.
- Definir scripts npm y dependencias (T-001).
- Probar la migración `0001_init.sql` contra Supabase local (T-002).
- Implementar y probar la lógica pura de dominio (T-003).
- Implementar extensión, motor de revisión, alertas, panel y webhook MoR (T-004–T-008).
- Validación con 10 tiendas Shopify y 5 no Shopify; envío a Chrome Web Store (T-008).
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

Todavía no hay scripts `npm` (se crean en T-001). Única comprobación disponible hoy:

```sh
python scripts/verify-docs.py
```

Comprueba: JSON i18n válido y paridad `es`/`en`, enlaces locales en Markdown, patrones sospechosos y presencia de tablas/funciones clave en la migración SQL.

Resultado de la última ejecución (2026-12-30): ver [`docs/tablero.md`](tablero.md) (T-000).

## Lo que no se pudo probar

- Migración SQL contra PostgreSQL/Supabase real (no hay Supabase CLI/proyecto local levantado).
- Renderizado de UI (no hay aplicación todavía).
- Push a `origin/dev` (no hay remoto configurado; los commits locales están en `dev`).
