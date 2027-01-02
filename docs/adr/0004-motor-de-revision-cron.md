# ADR 0004 — Motor de revisión programado cada hora

- **Estado:** Aceptada
- **Fecha:** 2026-12-30
- **Fuente:** P2, RF-05, RF-06, RNF-04

## Contexto

Cada monitor tiene una frecuencia de revisión (`interval_hours` de 1, 6 o 24 h) y un estado. El sistema debe consultar monitores pendientes, extraer valores, detectar cambios, registrar historial y disparar alertas sin intervención del usuario. Una ejecución por monitor o por usuario no escala ni encaja con el costo objetivo.

## Decisión

- Un único **cron horario** invoca la Edge Function `check-monitors`.
- La función selecciona los monitores con `status = 'ACTIVE'` y `(NOW() - last_checked_at) >= interval_hours` (o `last_checked_at IS NULL`), ordenados por `last_checked_at` y limitados a `REVIEW_BATCH_SIZE`.
- Incluye también los monitores en `ERROR` con `retry_at` cumplido (hasta 3 reintentos, DEC-017).
- Procesa cada monitor de forma aislada: si la extracción falla, marca `ERROR` y continúa.
- Tras una extracción exitosa: compara, inserta historial si hay cambio, evalúa la regla (`ANY` / `PRICE_DROP` / `STOCK`), dispara P3 si procede y actualiza `last_value` y `last_checked_at`.
- La función se protege con `CRON_SECRET` para invocaciones programadas; la revisión manual usa el mismo pipeline para un único monitor con rate limit.

**Concreción (T-006, `DEC-063`):** los lotes son de 5 y la función se llama a sí misma mientras salgan llenos; el límite es la CPU de cada llamada, no el tiempo. El bloqueo por monitor es la columna `attempted_at`.

## Alternativas consideradas

| Alternativa | Motivo de descarte |
|---|---|
| Un cron por monitor | Miles de invocaciones y gestión compleja; mayor costo |
| Revisión al abrir el popup | Solo funciona si el usuario abre la extensión; poco fiable |
| `setInterval` en la extensión | El navegador puede cerrarse; no es un proceso autónomo |
| Cola con workers dedicados | Complejidad y costo innecesarios para el MVP |
| Ejecución continua | Desperdicia recursos y no respeta intervalos |

## Consecuencias

- **Positivas:** una sola ejecución por hora; costo acotado; fácil de monitorizar; respeta el intervalo mínimo por plan y el máximo de monitores.
- **Negativas / riesgos:** la granularidad es de 1 hora (suficiente para `AGENCY` que revisa cada 1 h); si el lote se llena, algunos monitores esperan a la siguiente ejecución; posibles solapamientos si una ejecución supera 1 hora.
- **Mitigaciones:** lotes configurables, orden por vencimiento, bloqueo/`SKIP LOCKED` por monitor, timeout por fetch y re-invocación si queda trabajo pendiente.
