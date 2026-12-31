# Decisiones

Registro de decisiones del proyecto en formato `DEC-XXX`. Las decisiones derivadas del PDF fuente o de huecos detectados se marcan como tales; las que requieren aprobación explícita de Miguel se indican como **Pendiente de confirmar**.

| ID | Fecha | Decisión | Motivo | Origen / estado |
|---|---|---|---|---|
| DEC-001 | 2026-12-30 | Stack del MVP: TypeScript + React + Vite (Manifest V3), Supabase (Auth + PostgreSQL + RLS), Edge Functions (alternativa Cloudflare Workers), Telegram Bot + Resend, panel en Vercel y cobros con Merchant of Record | Máxima velocidad de desarrollo asistido por IA, empaquetado sencillo, costo marginal mínimo y requisitos del PDF | Fuente: PDF §3. **Aprobada** (por el documento y confirmación del plan) |
| DEC-002 | 2026-12-30 | El PDF fuente vive en `docs/fuente/` como documento de solo lectura; el resto de documentos enlazan a él | Mantener la raíz limpia y la fuente de verdad localizable dentro de `docs/` | Miguel confirmó mover el archivo (2026-12-30). **Aprobada** |
| DEC-003 | 2026-12-30 | Nombre de trabajo `Nylo` en la documentación y el repositorio; alternativas de marca del PDF (Zeko, Lumo, Kiro, Vexi, Zapi, Rivo, PinPrice, RivalPing) quedan como candidatos | El directorio del proyecto es `nylo`; el PDF no cierra nombre definitivo | **Supuesto / decisión derivada**; nombre definitivo pendiente |
| DEC-004 | 2026-12-30 | Añadir columnas de auditoría `created_at`/`updated_at` a `users` y `monitors` | Soporte operativo sin alterar las columnas especificadas en el PDF | **Decisión derivada** |
| DEC-005 | 2026-12-30 | Añadir tabla `webhook_events` y función `claim_webhook_event` para idempotencia del MoR | El caso borde 3 exige registrar `event_id` antes de modificar `plan_tier`, pero el diccionario del PDF no define tabla | **Decisión derivada** (obligada por el caso borde) |
| DEC-006 | 2026-12-30 | Aplicar cuotas de plan con trigger SQL `enforce_monitor_plan_limits` además de UI/API | RNF/seguridad: manipular la extensión no puede saltarse cuotas | **Decisión derivada** |
| DEC-007 | 2026-12-30 | El conteo de cuota usa monitores con `status = 'ACTIVE'` y el mensaje de rechazo es «Has alcanzado el límite de tu plan. Actualiza a Pro.» | Texto y criterio literal de P1 en el PDF | Fuente: PDF P1. **Aprobada** |
| DEC-008 | 2026-12-30 | En `AGENCY`, «3 usuarios» se pospone a una extensión `workspace_members`; el MVP no lo implementa | El modelo de datos del PDF no tiene organizaciones/asientos; evita bloquear el lanzamiento | **Decisión derivada**; requiere definición comercial antes de vender `AGENCY` multi-usuario. **Pendiente de confirmar** |
| DEC-009 | 2026-12-30 | «Múltiples alertas» de `AGENCY` se interpreta inicialmente como varios canales/destinatarios, pendiente de detalle | El PDF no define el alcance exacto | **Supuesto**; **Pendiente de confirmar** |
| DEC-010 | 2026-12-30 | Política de downgrade: no borrar datos; pausar monitores sobrantes y ajustar frecuencia mínima; bloquear nuevas activaciones por encima del límite | El PDF no define el comportamiento al bajar de plan; evita pérdida de datos | **Decisión derivada**. **Pendiente de confirmar** |
| DEC-011 | 2026-12-30 | El motor de revisión es un cron horario único con lotes y selección de vencidos, no un cron por monitor | Encaja con RNF-04 (costo mínimo) y los intervalos 1/6/24 h | **Decisión derivada** (ADR 0004) |
| DEC-012 | 2026-12-30 | El fallback de Shopify prueba JSON primero y, si falla, HTML/CSS; si ambos fallan deja `ERROR`, conserva `last_value` y ofrece reselección | Casos borde 1 y 2 del PDF | Fuente: PDF §7 y RF-02/RF-03 |
| DEC-013 | 2026-12-30 | Las alertas respetan el canal del plan: `FREE` solo email; `PRO`/`AGENCY` Telegram si hay `telegram_chat_id`, más email | Tabla de planes del PDF frente al pseudocódigo de P3 | **Decisión derivada** |
| DEC-014 | 2026-12-30 | La vinculación de Telegram usa un código de un solo uso enviado al bot | El PDF no detalla el flujo, solo exige `telegram_chat_id` | **Supuesto / decisión derivada** |
| DEC-015 | 2026-12-30 | Lint con oxlint en lugar de ESLint | El proyecto usa TypeScript 7 y `typescript-eslint` solo admite versiones anteriores a la 6.1; oxlint no depende del compilador | **Decisión derivada** |
| DEC-016 | 2026-12-30 | Un único punto es siempre separador decimal: `1.299` y `1299` son cifras distintas. El separador canónico es el punto; varios puntos sin coma son miles | Miguel: son cifras diferentes y el separador lo expresa. Coincide con el pseudocódigo del PDF | **Sustituida** por DEC-020 el mismo día |
| DEC-017 | 2026-12-30 | Los monitores en `ERROR` se reintentan solos 3 veces, una por hora, antes de avisar al usuario | Un fallo de red puntual no debe detener un monitor | Reintentos **aprobados** por Miguel; número y ritmo son **decisión derivada** |
| DEC-018 | 2026-12-30 | El alta de monitores y los cambios de plan pasan por las RPC `create_monitor` y `apply_subscription_event` (sustituye a `claim_webhook_event` de DEC-005); el cliente solo escribe columnas concretas | Evita saltarse cuotas, correos ajenos y pagos sin efecto | **Decisión derivada** (revisión de T-000) |
| DEC-019 | 2026-12-30 | Las migraciones se prueban con PGlite en `npm test` | Es Postgres real sin Docker y corre en CI; no sustituye la prueba en Supabase local (T-002) | **Decisión derivada** |
| DEC-020 | 2026-12-30 | Miles y decimales se distinguen siempre: en español se muestra espacio para miles y coma para decimales (`1 299,50`). Al leer una tienda, un punto seguido de tres cifras es separador de miles (`1.299 €` → 1 299) y `19.99` sigue siendo decimal | Miguel: conviene diferenciarlos. Además, con DEC-016 una bajada de `1.299 €` a `999 €` no avisaba | Separadores **aprobados** por Miguel; la regla de lectura y mantener `1,299.50` en inglés son **decisión derivada** |
| DEC-021 | 2026-12-30 | Un texto con varios números no es un precio válido, y una coma que no forma grupos de tres cifras es decimal (`19,9` → 19,9). El usuario ve el motivo y puede volver a seleccionar solo el precio; nunca falla en silencio | El pseudocódigo del PDF quita todo lo que no son cifras, así que `$19.99 (-20%)` daría 19,9920 y `19,9`, 199. Es mejor no leer que avisar con un precio falso | **Aprobada** por Miguel (2026-12-30) la de varios números y su aviso; la de la coma es **decisión derivada** (T-003) |
| DEC-022 | 2026-12-30 | Docker se usa solo desde la terminal, con Docker Engine en WSL y sin Docker Desktop, y se apaga al terminar. De Supabase se arranca solo la base (`supabase db start`); cualquier otro servicio se justifica antes a Miguel | Ahorrar recursos del equipo | **Aprobada** por Miguel |

## Cómo añadir una decisión

1. Asignar el siguiente `DEC-XXX`.
2. Fecha en formato `AAAA-MM-DD`.
3. Escribir decisión y motivo; si no está en el PDF, marcar **decisión derivada** o **supuesto**.
4. Si requiere aprobación de Miguel, dejar estado **Pendiente de confirmar** hasta que la confirme.
