# Documentación del proyecto Nylo

Esta carpeta reúne la documentación técnica y funcional del **Monitor de Precios y Stock para E-commerce (Extensión Chrome B2B)**, elaborada a partir del documento fuente [Documentación Técnica y Plan de Ejecución - Extensión Monitor E-com B2B.pdf](fuente/Documentación%20Técnica%20y%20Plan%20de%20Ejecución%20-%20Extensión%20Monitor%20E-com%20B2B.pdf), conservado en [`docs/fuente/`](fuente/).

## Mapa de lectura

| # | Documento | Para quién | Qué responde |
|---|---|---|---|
| 01 | [Visión y estrategia](01-vision-y-estrategia.md) | Producto, negocio | Por qué existe, a quién sirve y cómo se diferencia |
| 02 | [Requisitos](02-requisitos.md) | Producto, desarrollo, QA | Qué debe hacer el sistema y cómo se acepta |
| 03 | [Arquitectura](03-arquitectura.md) | Desarrollo, DevOps | Cómo se compone y cómo se comunica |
| 04 | [Modelo de datos](04-modelo-de-datos.md) | Desarrollo, datos | Tablas, tipos, restricciones, RLS e idempotencia |
| 05 | [Procesos de negocio](05-procesos-de-negocio.md) | Desarrollo, producto | P1 alta de monitor, P2 revisión periódica, P3 alertas |
| 06 | [Lógica de precios y alertas](06-logica-precios-y-alertas.md) | Desarrollo, QA | Normalización numérica y reglas `ANY` / `PRICE_DROP` / `STOCK` |
| 07 | [Casos borde](07-casos-borde.md) | Desarrollo, soporte | Fallos previsibles y acción esperada |
| 08 | [Planes y cuotas](08-planes-y-cuotas.md) | Producto, desarrollo | Límites `FREE`, `PRO` y `AGENCY` |
| 09 | [Internacionalización](09-internacionalizacion.md) | Desarrollo, contenido | Diccionarios `es`/`en` y formato de moneda |
| 10 | [Plan de ejecución](10-plan-de-ejecucion.md) | Todo el equipo | Hoja de ruta de 2 semanas y entregables |
| 11 | [Pruebas y validación](11-pruebas-y-validacion.md) | QA, producto | Matriz de pruebas y validación con tiendas reales |
| 12 | [Despliegue y operación](12-despliegue-y-operacion.md) | DevOps | Entornos, secretos, cron, monitoreo y costos |
| 13 | [Identidad y go-to-market](13-identidad-y-go-to-market.md) | Marketing, producto | Nombres, contenido y meta de validación |
| 14 | [Landing de lista de espera](14-landing-lista-de-espera.md) | Diseño, desarrollo | Estructura, arte, animaciones y formulario |
| — | Política de privacidad de la landing: [español](privacidad/privacidad-es.md) e [inglés](privacidad/privacy-en.md) | Producto, legal | Texto completo para `/privacidad` y `/en/privacy`; faltan la fecha y el domicilio |
| — | Política de privacidad vigente de la landing ([`es`](../landing/src/privacy/es.md), [`en`](../landing/src/privacy/en.md)) | Producto, desarrollo | Texto que se publica en `/privacidad` y `/en/privacy`, sin los datos del responsable |
| — | [Trazabilidad](trazabilidad.md) | Todo el equipo | Requisito → componente → prueba |
| — | [Estado](estado.md) | Todo el equipo | Foto actual, siguiente paso y pendientes |
| — | [Tablero](tablero.md) | Todo el equipo | Única fuente del estado de las tareas |
| — | [Decisiones](decisiones.md) | Producto, desarrollo | Registro `DEC-XXX` de decisiones y supuestos |
| — | [Ideas y propuestas](ideas-y-propuestas.md) | Producto | Registro `IDEA-XXX` de propuestas futuras |
| — | [ADRs](adr/) | Desarrollo | Decisiones de arquitectura y sus consecuencias |
| — | [Documento fuente](fuente/Documentación%20Técnica%20y%20Plan%20de%20Ejecución%20-%20Extensión%20Monitor%20E-com%20B2B.pdf) | Todo el equipo | PDF original de especificación y plan de ejecución |

## Convenciones de esta documentación

- **Fuente de verdad:** el PDF de referencia. Cuando un detalle no está en el PDF se marca explícitamente como **decisión derivada** o **supuesto**.
- **Identificadores:** los requisitos conservan los códigos originales (`RF-01`…`RF-06`, `RNF-01`…`RNF-04`) y los procesos `P1`, `P2`, `P3`.
- **Estados y reglas:** se escriben en mayúsculas y en formato de código (`ACTIVE`, `PRICE_DROP`, etc.) tal como aparecen en el documento fuente.
- **Idioma:** documentación en español; los identificadores de código y claves i18n en inglés.
- **Alcance:** el MVP implementa únicamente los requisitos del PDF. Las extensiones necesarias para cerrar huecos (por ejemplo, asientos de agencia o idempotencia de webhooks) se señalan como **hueco detectado** o **extensión mínima**.

## Huecos detectados en el documento fuente

Estos puntos no están completamente definidos en el PDF y se documentan con una propuesta concreta:

1. **Acceso para 3 usuarios en `AGENCY`:** el modelo de datos solo define `users`, `monitors` e `history`. Se propone una tabla futura `workspace_members` (ver [Modelo de datos](04-modelo-de-datos.md#extensiones-previstas)).
2. **Idempotencia de webhooks del MoR:** el caso borde exige registrar `event_id`, pero el diccionario no incluye tabla. Se añade `webhook_events` en la migración inicial.
3. **Campos de auditoría:** el diccionario no incluye `created_at`/`updated_at`; se añaden como columnas de soporte sin alterar las columnas especificadas.
4. **Regla `STOCK`:** el pseudocódigo usa `EsEstadoStockDiferente`; se define el concepto de estado de stock normalizado en [Lógica de precios y alertas](06-logica-precios-y-alertas.md#reglas-de-alerta).
5. **«Múltiples alertas» en `AGENCY`:** se interpreta como varios canales y destinatarios; el detalle queda pendiente de definición comercial.
6. **Proveedor MoR:** el PDF no elige marca; la arquitectura define una interfaz de webhook agnóstica y usa `MOR_PROVIDER` como configuración.

## Estado del repositorio

| Artefacto | Estado |
|---|---|
| Documentación (`docs/`) | Completa para el MVP |
| Árbol de directorios | Creado |
| Esquema SQL y RLS (`supabase/migrations/0001_init.sql`) | Creado |
| Diccionarios i18n (`extension/src/i18n`, `dashboard/src/i18n`) | Creados con claves base |
| Verificación documental (`scripts/verify-docs.py`) | Creada y en verde |
| Configuración de build (Vite, TypeScript, package.json) | Scaffold, lint, pruebas y CI creados (T-001) |
| Código de aplicación | Placeholder mínimo de panel y popup; funcionalidades pendientes (Semanas 1–2) |
| Repositorio Git | Publicado en `origin` (`main` + `dev`), con hooks |
