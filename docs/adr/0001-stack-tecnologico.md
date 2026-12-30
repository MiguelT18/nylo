# ADR 0001 — Stack tecnológico del MVP

- **Estado:** Aceptada
- **Fecha:** 2026-12-30
- **Fuente:** Documento de especificación, sección 3

## Contexto

El MVP debe lanzarse en 2 semanas con desarrollo asistido por IA, empaquetado sencillo como extensión de navegador y un backend sin operación de servidores. El documento fuente descarta explícitamente lenguajes experimentales o de nicho para el MVP para evitar fricción en el empaquetado, falta de SDKs y tiempo perdido en depuración de bajo nivel.

## Decisión

Usar:

- **Extensión:** React + TypeScript + Vite con **Manifest V3**.
- **Backend y datos:** **Supabase** (Auth + PostgreSQL + RLS).
- **Motor de revisión:** Supabase **Edge Functions** (alternativa: Cloudflare Workers).
- **Alertas:** Bot de **Telegram** + **Resend**.
- **Panel web:** React + TypeScript + Vite desplegado en **Vercel**.
- **Cobros:** **Merchant of Record (MoR)** para suscripciones e impuestos internacionales.

## Alternativas consideradas

| Alternativa | Motivo de descarte |
|---|---|
| JavaScript sin tipos | Menos seguridad en un dominio con datos de facturación y moneda; el PDF fija TypeScript |
| Frameworks no React | El PDF fija React; además hay más ejemplos y soporte para MV3 |
| Backend propio (Node/VPS) | Costo fijo y operación no justificables en validación (RNF-04) |
| Firebase | Auth y base de datos NoSQL; el modelo del PDF es relacional y Supabase está fijado |
| Pasarela de pago propia (p. ej. Stripe + impuestos) | El PDF exige Merchant of Record para evitar fricción administrativa e impuestos internacionales |
| Lenguajes de sistemas/experimentales | Descartados explícitamente por el documento fuente para el MVP |

## Consecuencias

- **Positivas:** un solo lenguaje (TypeScript) en toda la pila; ecosistema maduro; autenticación y base de datos integradas; despliegue rápido; encaja con RNF-01 (MV3) y RNF-04 (costo mínimo).
- **Negativas / riesgos:** dependencia de Supabase y sus límites de Edge Functions; RLS debe diseñarse con cuidado; el MoR añade una dependencia externa y un webhook que hay que asegurar; el ecosistema cambia rápido y hay que fijar versiones.
- **Mitigaciones:** migraciones SQL versionadas, pruebas de RLS, interfaz de webhook agnóstica del proveedor, secretos fuera del cliente.
