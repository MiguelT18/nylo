# Ideas y propuestas

Registro de ideas y propuestas en formato `IDEA-XXX`. Estados posibles: `Propuesta`, `En análisis`, `Aprobada`, `Descartada`, `Implementada`.

| ID | Idea / propuesta | Estado | Notas |
|---|---|---|---|
| IDEA-001 | `workspace_members` para `AGENCY`: organizaciones y hasta 3 usuarios con roles | Propuesta | Bloquea vender `AGENCY` como multi-usuario; requiere definir modelo y RLS por pertenencia |
| IDEA-002 | Tabla `alert_deliveries` con auditoría de envíos, reintentos y errores | Propuesta | Útil para depurar Telegram/Resend y medir entregabilidad |
| IDEA-003 | Monitorizar una variante específica de Shopify (`variant_id`) | Propuesta | El MVP usa la variante principal; guardar `variant_id`/`variant_title` en `monitors` |
| IDEA-004 | Retención diferenciada de historial: 30 días en `FREE`, completa en `PRO`/`AGENCY` | Aprobada (`DEC-042`) | Alinear la tabla de planes («historial completo») y controlar costos de almacenamiento |
| IDEA-005 | Múltiples destinatarios de alerta (emails/Telegram) para `AGENCY` | Propuesta | Aclarar «múltiples alertas» con Miguel; tabla de destinatarios por monitor/usuario |
| IDEA-006 | Reintentos con backoff y cola para tiendas con 429/5xx | Propuesta | Mejora fiabilidad del motor sin bloquear el lote |
| IDEA-007 | Detección automática de moneda y país de la tienda | Propuesta | El MVP asume moneda única por monitor; útil para expansión global |
| IDEA-008 | Portal de facturación del MoR enlazado desde el panel | Propuesta | Reducir fricción de cambio de plan/bajas |
| IDEA-009 | Gráficas avanzadas y comparativa de competidores | Propuesta | Posterior a la validación con 3 clientes pagos |
| IDEA-010 | Extensión para Firefox (WebExtensions) | Propuesta | El MVP cubre Chrome, Brave y Opera (Chromium); evaluar tras validación |
| IDEA-011 | Script de verificación documental `scripts/verify-docs.py` | Implementada | Creado en T-000; comprueba JSON i18n, enlaces Markdown y SQL base |
| IDEA-012 | Soporte de múltiples idiomas adicionales (pt, fr) | Propuesta | Solo `es` y `en` en el MVP (RNF-03) |
| IDEA-013 | Notificación cuando un monitor lleva varios días en `ERROR` | Propuesta | El caso borde 1/2 ya avisa; añadir recordatorio/reintento programado |
| IDEA-014 | Exportación CSV con filtros por fecha/monitor | Propuesta | El MVP exporta el historial del monitor; ampliar en panel |
| IDEA-015 | Cómo leer las tiendas Shopify: (a) pedir autorización escrita a Shopify y registrar el lector con Web Bot Auth; (b) leer desde el navegador del usuario; (c) empezar solo con otras tiendas mediante el selector visual; (d) Global Catalog de Shopify | En análisis | [Riesgo](03-arquitectura.md#lectura-automática-de-tiendas-shopify). (b) no revisa con el navegador cerrado y no está claro que las condiciones lo permitan; (c) exige mirar las condiciones de cada tienda; (d) no permite guardar datos, así que no sirve para el historial. **(a) está pedida** desde el 2026-12-31, sin respuesta ni plazo |

## Cómo añadir una idea

1. Asignar el siguiente `IDEA-XXX`.
2. Describir la idea y su estado (`Propuesta`, `En análisis`, `Aprobada`, `Descartada`, `Implementada`).
3. Enlazar el requisito o decisión afectada si aplica.
4. No implementar ideas `Propuesta` sin aprobación y sin tarea en [`tablero.md`](tablero.md).
