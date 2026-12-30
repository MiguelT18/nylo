# ADR 0002 — Arquitectura serverless sobre Supabase

- **Estado:** Aceptada
- **Fecha:** 2026-12-30
- **Fuente:** RNF-04, sección 3 de la especificación

## Contexto

Durante la etapa de validación (primeros 3 clientes pagos) el producto debe operar con **costo marginal mínimo** y cerca de **costo fijo cero**. El motor de revisión solo necesita ejecutarse cada hora, por lo que mantener servidores o contenedores dedicados no está justificado.

## Decisión

- Centralizar autenticación, datos y lógica de servidor en **Supabase**.
- Ejecutar el motor de revisión como **Edge Function** programada (`check-monitors`) cada hora.
- Exponer el webhook de suscripciones como otra Edge Function (`mor-webhook`).
- Mantener el panel web estático en **Vercel** y la extensión sin backend propio.
- Usar **Cloudflare Workers** solo como alternativa si Supabase Edge Functions no cumple tiempo de ejecución, concurrencia o costo.

## Alternativas consideradas

| Alternativa | Motivo de descarte o postergación |
|---|---|
| Cloudflare Workers + Cron Triggers | Buena opción; añade otro proveedor y duplicación de secretos. Se mantiene como plan B |
| Vercel Cron + Serverless Functions | Repartiría datos entre Supabase y Vercel; más configuración |
| Servidor VPS/contenedor | Costo fijo y mantenimiento incompatibles con RNF-04 y el plazo de 2 semanas |
| Cron local en la extensión | No es fiable: el navegador puede estar apagado y multiplicaría peticiones por usuario |

## Consecuencias

- **Positivas:** costo cero o casi cero en validación; sin servidores que administrar; RLS y Auth integrados; un solo lugar para datos y secretos de servidor.
- **Negativas / riesgos:** límites de tiempo de ejecución y concurrencia de Edge Functions; vendor lock-in moderado; arranque en frío; el scheduler debe configurarse explícitamente.
- **Mitigaciones:** procesar monitores en lotes (`REVIEW_BATCH_SIZE`), timeout de fetch, índice de vencidos, `service_role` solo en servidor, y abstracción suficiente para migrar el motor a Cloudflare Workers si hiciera falta.
