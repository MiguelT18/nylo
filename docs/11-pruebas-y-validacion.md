# 11 — Estrategia de pruebas y validación

## Objetivos

- Verificar que la extracción (Shopify JSON y selector CSS) es fiable en tiendas reales.
- Garantizar que las reglas de alerta y la normalización de precios manejan formatos internacionales.
- Comprobar aislamiento por usuario (RLS), cuotas por plan e idempotencia de webhooks.
- Validar la extensión MV3 en **Chrome, Brave y Opera**.
- Validar la interfaz en **español e inglés**.

## Pirámide de pruebas

| Nivel | Qué cubre | Dónde | Herramienta sugerida |
|---|---|---|---|
| Unitarias | Normalización de precios, reglas de alerta, límites de plan, detección de URL Shopify, formateo de mensajes | `packages/shared/tests/` | Vitest |
| Unitarias UI | Componentes, diccionarios i18n, paridad de claves | `extension/tests/`, `dashboard/tests/` | Vitest + Testing Library |
| Esquema, cuotas y permisos | Migraciones, triggers, RLS, RPC e idempotencia | `supabase/tests/` | Vitest: PGlite (`pnpm test`, sin Docker) y Supabase local (`pnpm test:db`) |
| Integración backend | P1 (alta), P2 (revisión), P3 (alertas), trigger de cuotas, RLS, webhook idempotente | `supabase/tests/` | Deno test + Supabase local/emulador |
| E2E extensión | Instalación MV3, login, selector visual, alta, revisión manual, alertas | `extension/tests/e2e/` (propuesto) | Playwright con Chrome/Brave/Opera |
| Validación manual real | 10 tiendas Shopify + 5 no Shopify | Checklist de abajo | Navegador real + extensión cargada |

## Casos de prueba — normalización de precios

| ID | Entrada | Salida esperada |
|---|---|---|
| T-PRICE-01 | `$1,299.50` | `1299.50` |
| T-PRICE-02 | `1.299,50 €` | `1299.50` |
| T-PRICE-03 | `19,99 €` | `19.99` |
| T-PRICE-04 | `19.99` | `19.99` |
| T-PRICE-05 | `1,299 €` | `1299` |
| T-PRICE-06 | `1.299.000,00` | `1299000.00` |
| T-PRICE-07 | `USD 1,234.00` | `1234.00` |
| T-PRICE-08 | `0,50` | `0.50` |
| T-PRICE-09 | `12` | `12` |
| T-PRICE-10 | `gratis` / texto vacío | error `INVALID_PRICE` |
| T-PRICE-11 | `1.299 €` | `1299` (DEC-020) |
| T-PRICE-12 | `1.299.000` | `1299000` |
| T-PRICE-13 | `1 299,50 €` | `1299.50` |
| T-PRICE-14 | `0.299` | `0.299` |
| T-PRICE-15 | `1.29.9` | error `INVALID_PRICE` |
| T-PRICE-16 | `19,9 €` | `19.9` (DEC-021) |
| T-PRICE-17 | `19,99 € 29,99 €` / `19,9929,99` / `$19.99 (-20%)` / `$15⏎100` / `Talla 42⇥150 €` | error `INVALID_PRICE` |
| T-PRICE-18 | `Rs.1,29,999.00` | `129999.00` |
| T-PRICE-19 | `CHF 1'299.50` | `1299.50` |
| T-PRICE-20 | `€ 1.299,-` | `1299` |
| T-PRICE-21 | `379€95` / `1 299€95 TTC` | `379.95` / `1299.95` |
| T-PRICE-22 | `10€20€` / `50€10%` / `5€10 unidades` / `379€955` | error `INVALID_PRICE` |

## Casos de prueba — reglas de alerta

| ID | Regla | Anterior | Nuevo | Notifica |
|---|---|---|---|---|
| T-ALERT-01 | `ANY` | `$19.99` | `$19.99` | No |
| T-ALERT-02 | `ANY` | `$19.99` | `$20.99` | Sí |
| T-ALERT-03 | `ANY` | `in stock` | `out of stock` | Sí |
| T-ALERT-04 | `PRICE_DROP` | `$19.99` | `$17.50` | Sí |
| T-ALERT-05 | `PRICE_DROP` | `$19.99` | `$25.00` | No (actualiza valor e historial) |
| T-ALERT-06 | `PRICE_DROP` | `$19.99` | `$19.99` | No |
| T-ALERT-07 | `PRICE_DROP` | `1.299,50 €` | `1.199,00 €` | Sí |
| T-ALERT-08 | `STOCK` | `in stock` | `out of stock` | Sí |
| T-ALERT-09 | `STOCK` | `available` | `en stock` | No (mismo estado canónico) |
| T-ALERT-10 | `STOCK` | `in stock` | `unknown text` | No (`UNKNOWN_STOCK`; conserva el valor anterior, DEC-039) |
| T-ALERT-11 | `PRICE_DROP` | `gratis` | `19.99` | No (anterior inválido; registrar error) |
| T-ALERT-12 | `PRICE_DROP` | `1.299 €` | `999 €` | Sí |
| T-ALERT-13 | `STOCK` | `Quantité en stock : 6` / `Lagervara, 8 st.` | `Rupture` / `Lagervara, 7 st.` | Sí / No |
| T-ALERT-14 | `PRICE_DROP` y `STOCK` | lectura fiable | lectura dudosa | No; conserva el valor anterior y registra el error |

## Casos de prueba — cuotas y planes

Ver la matriz completa en [Planes y cuotas](08-planes-y-cuotas.md#pruebas-de-cuota). Como mínimo:

- `FREE` permite 3 activos y rechaza el 4.º con el mensaje exacto.
- `FREE` rechaza frecuencia `6`; `PRO` rechaza `1`; `AGENCY` acepta `1`.
- Un `INSERT` directo a Supabase que excede cuota es rechazado por el trigger/RLS.
- Downgrade `PRO → FREE` con monitores sobrantes: no se borra nada; los sobrantes se pausan.

## Casos de prueba — procesos y casos borde

| ID | Escenario | Resultado esperado |
|---|---|---|
| T-P1-01 | Alta en tienda Shopify con `.json` accesible | `is_shopify=true`, `title` y precio extraídos, monitor `ACTIVE`, history inicial |
| T-P1-02 | Alta en tienda no Shopify | Se activa selector; se guarda `css_selector` + valor inicial; monitor `ACTIVE` |
| T-P1-03 | Usuario cancela selector (`Esc`) | No se crea monitor ni historial |
| T-P2-01 | Monitor `ACTIVE` con intervalo vencido, sin cambio | Solo actualiza `last_checked_at` |
| T-P2-02 | Cambio de valor | Inserta `history`, evalúa regla, actualiza `last_value` y `last_checked_at` |
| T-P2-03 | Extracción falla | `status=ERROR`; no se toca `last_value`; se conserva `last_checked_at`; se programa un reintento |
| T-P2-06 | Monitor en `ERROR` con `retry_at` cumplido | Se reintenta; si lee bien vuelve a `ACTIVE` con `failed_attempts = 0` |
| T-P2-07 | Cuarto fallo seguido | `retry_at = NULL`, un solo aviso y sin más reintentos |
| T-P2-04 | Monitor `PAUSED` | No se selecciona por el cron |
| T-P2-05 | Monitor con intervalo 6 h revisado hace 3 h | No se selecciona |
| T-P3-01 | Regla cumple y Telegram vinculado (Pro) | Envía Telegram y email |
| T-P3-02 | Regla cumple, `FREE`, Telegram vinculado | Solo email |
| T-P3-03 | Regla cumple, sin Telegram | Solo email |
| T-P3-04 | Fallo de Telegram o Resend | Historial y `last_value` permanecen; se registra error |
| T-EDGE-01 | Shopify `.json` devuelve 403, hay `css_selector` | Fallback HTML exitoso; sin estado `ERROR` |
| T-EDGE-02 | Shopify `.json` falla y fallback falla | `ERROR` + `last_value` conservado; aviso al agotar los reintentos |
| T-EDGE-03 | Selector ya no existe | `ERROR`, botón «Volver a seleccionar elemento» |
| T-EDGE-04 | Same webhook reenviado 2 veces | `plan_tier` cambia una sola vez |
| T-EDGE-05 | Firma de webhook inválida | Rechazado, sin cambio de plan |
| T-EDGE-06 | Revisión manual repetida en <60 s | Rate limit; mensaje informativo |
| T-EDGE-07 | Monitor eliminado durante cron | Sin error fatal; no se recrea ni actualiza |
| T-EDGE-08 | Dirección interna, también por redirección o DNS | No se abre ni se reintenta |
| T-EDGE-09 | Tienda Shopify | Ninguna petición; si la página resulta serlo, no se reintenta |
| T-EDGE-10 | Cambia la moneda, hay varios valores o el producto lleva a la portada | Lectura fallida; conserva `last_value` y no avisa |
| T-EDGE-11 | El `robots.txt` de la tienda no permite la página | No se abre ni se reintenta; un solo aviso con el motivo |

## Casos de prueba — RLS y seguridad

| ID | Escenario | Resultado esperado |
|---|---|---|
| T-RLS-01 | Usuario A intenta leer monitores de B | 0 filas / denegado |
| T-RLS-02 | Usuario A intenta insertar monitor con `user_id=B` | Denegado: el alta solo pasa por `create_monitor`, que usa el usuario de la sesión |
| T-RLS-03 | Usuario A intenta actualizar `users.plan_tier` | Denegado (columna sin permiso) |
| T-RLS-04 | Usuario A inserta `history` directamente | Denegado (solo service role) |
| T-RLS-07 | Usuario A intenta cambiar `email`, `telegram_chat_id`, `last_checked_at` o `last_value` | Denegado (columna sin permiso) |
| T-RLS-08 | Usuario A pone foto a un monitor propio, a uno de B, o algo que no es un JPEG pequeño incrustado | Aceptada; 0 filas; denegado por `CHECK` |
| T-RLS-05 | Usuario A intenta leer `webhook_events` | Denegado |
| T-RLS-06 | Consulta con `service_role` del motor | Acceso permitido; RLS omitido |
| T-AUTH-01 | Magic Link caducado o reutilizado | Rechazado; se puede solicitar otro |
| T-AUTH-02 | Sesión expirada en extensión | Se refresca o se solicita login sin perder formulario |
| T-AUTH-03 | Se cancela el acceso con Google | Aviso propio; se puede repetir o usar el correo |

## Validación manual con tiendas reales (Días 10–11)

**Muestra obligatoria del PDF:**

- **10 tiendas Shopify reales** (distintos temas y monedas).
- **5 tiendas no Shopify** con selector visual.

**Checklist por tienda:**

1. Registrar URL y resultado de la detección automática (`is_shopify`).
2. Verificar precio extraído (o seleccionar elemento) y disponibilidad.
3. Crear monitor con regla `PRICE_DROP` y comprobar que aparece en la lista con estado y `last_checked_at`.
4. Forzar «Revisar ahora» y verificar actualización/estado.
5. Simular o esperar un cambio real y confirmar alerta (email/Telegram) y fila en `history`.
6. Revisar símbolos y formatos: `$`, `€`, `£`, coma decimal, punto decimal, separadores de miles.
7. Anotar incidencias de selector/DOM y corregir en el mismo día si bloquean.

**Cobertura de formatos mínima:**

| Formato | Ejemplo | Tiendas objetivo |
|---|---|---|
| US | `$1,299.50` | 2+ |
| Europeo | `1.299,50 €` | 2+ |
| Decimal coma sin miles | `19,99 €` | 2+ |
| Decimal punto sin miles | `19.99` | 2+ |
| Entero sin decimales | `1,299` / `1.299` | 1+ |
| Stock | `In stock` / `Agotado` / `Out of stock` | 3+ |

## Prueba con 20 tiendas que no son Shopify (T-014)

Del 2026-12-31 al 2027-01-01 se leyeron dos productos por tienda en cinco rondas, a ritmo bajo y con la identidad de Nylo. Son peticiones simples desde una red doméstica, sin ejecutar el JavaScript de la página. Una tienda cuenta si sus dos productos se leen bien.

| Dato | Tiendas | Por qué fallan las demás |
|---|---|---|
| Precio visible | 18 de 20 | Una bloquea la página de producto (403); en otra, el precio lo escribe JavaScript |
| Stock visible | 15 de 20 | En tres no se encontró escrito en los dos productos; otra solo indica el plazo de entrega; la quinta es la que bloquea |
| Los dos | 14 de 20 | |

- **Acierto:** de 190 lecturas, 159 recibieron la página. Las 150 de precio coinciden con el dato interno de la tienda, y ninguna de las 128 de stock lo contradice (dos tiendas no lo dan).
- **Lecturas perdidas:** 31, por no resolver el dominio (24) o por tiempo agotado (7). Apuntan a la red del equipo de prueba. Cada una de las 19 tiendas legibles respondió en al menos cuatro rondas y ninguna empezó a rechazar a Nylo.
- **Dato interno (`schema.org`):** las cuatro tiendas que abren pero no muestran un stock claro sí lo dan ahí. Para el precio no basta: en una tienda no coincidía con el precio normal.
- **Límites:** las rondas no salieron cada seis horas exactas. Solo cambió un precio y ningún stock, así que la detección de cambios de stock no queda probada.

**Las 145 tiendas miradas antes de elegir:**

| Resultado | Tiendas |
|---|---|
| No entregan la portada a Nylo | 51 |
| No responden | 22 |
| Son Shopify (sin leer) | 6 |
| Abren y se probaron | 20 |
| Abren, pero se descartaron por sus condiciones o su `robots.txt` | 27 |
| Abren, sin probar: condiciones no concluyentes o no localizadas | 19 |

Contando también las descartadas, el máximo técnico es de 66 de 145. Si las 46 sin probar se comportaran como las 20 probadas, se leería el precio en unas 59, el stock en unas 50 y los dos en unas 46. Es una **estimación (supuesto)**: la muestra no es aleatoria y en las descartadas no se leyó ningún producto. La revisión de condiciones no es un dictamen legal.

## Compatibilidad de navegadores (RNF-01)

- Cargar la extensión desempaquetada en **Chrome**, **Brave** y **Opera** (versiones estables de escritorio).
- Verificar: popup, login OAuth/Magic Link, inyección del content script, selector visual, Service Worker, almacenamiento de sesión, revisión manual.
- No usar APIs exclusivas de un navegador ni scripts remotos (CSP MV3).

## Pruebas de idioma (RNF-03)

- Cambiar entre `es` y `en` en popup y panel; comprobar que no queda texto sin traducir.
- Verificar mensajes de error, estados y plantillas de alerta en ambos idiomas.
- Test automático de paridad de claves `es.json` / `en.json` en extensión y panel.

## Criterios de salida para lanzar (Día 11)

- [ ] 10 tiendas Shopify + 5 no Shopify validadas y documentadas.
- [ ] Todos los casos T-PRICE, T-ALERT, T-RLS y T-EDGE críticos pasan.
- [ ] Extensión operativa en Chrome, Brave y Opera.
- [ ] `FREE`/`PRO` y webhooks verificados end-to-end (Telegram + email + cambio de plan).
- [ ] i18n `es`/`en` completo; sin textos hardcodeados.
- [ ] Política de privacidad, capturas y ficha de Chrome Web Store listos.
- [ ] Sin errores bloqueantes abiertos.
