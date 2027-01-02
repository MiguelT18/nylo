# 06 — Lógica de precios y alertas

## Normalización de precios internacionales

Los precios se almacenan como **texto** en `monitors.last_value` y `history.value` porque una misma regla `STOCK` puede guardar valores no numéricos (`in_stock`, `out_of_stock`, etc.). Antes de comparar precios se normaliza el texto a un número decimal.

### Pseudocódigo fuente

```text
FUNCION NormalizarPrecio(texto_crudo: CADENA) -> DECIMAL
INICIO
  limpio <- EliminarCaracteresNoNumericos(texto_crudo, permitir=".,")
  SI limpio contiene "," Y "." ENTONCES
    SI Posicion(",") > Posicion(".") ENTONCES
      // Formato europeo: 1.299,50
      limpio <- Reemplazar(limpio, ".", "")
      limpio <- Reemplazar(limpio, ",", ".")
    SINO
      // Formato estadounidense: 1,299.50
      limpio <- Reemplazar(limpio, ",", "")
    FIN SI
  SINO SI limpio contiene "," ENTONCES
    SI CantidadDigitosDespuesDe(",") == 2 ENTONCES
      limpio <- Reemplazar(limpio, ",", ".")
    SINO
      limpio <- Reemplazar(limpio, ",", "")
    FIN SI
  FIN SI
  RETORNAR ConvertirADecimal(limpio)
FIN
```

### Reglas precisas

1. **Un solo número:** si el texto contiene varios (`19,99 € 29,99 €`, `$19.99 (-20%)`), el resultado es `INVALID_PRICE`; unirlos daría un precio falso (DEC-021). Un espacio de la misma línea (normal, duro, fino o estrecho) o un apóstrofo entre grupos de tres cifras separa miles; un salto de línea o un tabulador separa números distintos, así que `$15⏎100` es `INVALID_PRICE`.
2. **Eliminar caracteres no numéricos** excepto dígitos, `.` y `,`. También se eliminan espacios, símbolos de moneda (`$`, `€`, `£`, `¥`), letras y separadores de miles no estándar.
3. **Ambos separadores presentes:** el que aparece **más a la derecha** es el separador decimal.
   - `,` más a la derecha → formato europeo (`1.299,50` → `1299.50`).
   - `.` más a la derecha → formato estadounidense (`1,299.50` → `1299.50`).
4. **Solo coma o solo punto** (DEC-020 y DEC-021, extienden el pseudocódigo):
   - Grupos completos de tres cifras que no empiezan por 0 → miles, se eliminan (`1.299` y `1,299` → `1299`, `1.299.000` → `1299000`). Con coma se admiten también los grupos de la India (`1,29,999`).
   - En cualquier otro caso con un solo separador → decimal (`19,99` y `19.99` → `19.99`, `19,9` → `19.9`, `0.299` → `0.299`).
   - Varios separadores que no forman grupos → `INVALID_PRICE`.
5. **Símbolo como coma** (T-013): `379€95` → `379.95`. Exige un solo símbolo (`€`, `£` o `$`), exactamente dos cifras detrás y nada más, salvo el impuesto (`TTC`, `HT`, `IVA`, `TVA`). `5€10 unidades` o `50€10%` son `INVALID_PRICE`.
6. **Sin dígitos** o resultado no parseable → error `INVALID_PRICE`.
7. **Precisión:** usar aritmética decimal (no coma flotante binaria) para comparar importes; como mínimo, comparar con dos decimales.

### Ejemplos de prueba

| Entrada | Formato | Resultado |
|---|---|---|
| `$1,299.50` | EE. UU. | `1299.50` |
| `1,299.50 USD` | EE. UU. | `1299.50` |
| `1.299,50 €` | Europeo | `1299.50` |
| `19,99 €` | Europeo | `19.99` |
| `19.99` | Decimal estándar | `19.99` |
| `1,299 €` | Miles sin decimales | `1299` |
| `1.299 €` | Un punto con tres cifras: miles (DEC-020) | `1299` |
| `1 299,50 €` | Espacio para miles | `1299.50` |
| `1.299.000` | Varios puntos: miles (DEC-020) | `1299000` |
| `1.299.000,00` | Europeo con millones | `1299000.00` |
| `379€95` | Francés, símbolo como coma | `379.95` |
| `0,50` | Europeo | `0.50` |
| `12` | Entero | `12` |
| `gratis` | No numérico | error `INVALID_PRICE` |

## Reglas de alerta

| Regla | Condición de disparo | Comparación | Notas |
|---|---|---|---|
| `ANY` | `valor_nuevo_raw != monitor.last_value` | Texto exacto (tras recortar espacios) | Detecta cualquier cambio de precio o stock, incluso subidas |
| `PRICE_DROP` | `precio_nuevo < precio_anterior` | Normalizado decimal | Solo bajadas de precio; una subida actualiza `last_value` e historial pero no alerta |
| `STOCK` | `EsEstadoStockDiferente(last_value, valor_nuevo_raw)` | Estado de stock normalizado | Cambios de disponibilidad |

### `ANY`

- Compara el texto capturado con `monitors.last_value` (ambos normalizados con `trim`).
- Se dispara con cualquier diferencia, incluyendo cambios de formato que representen el mismo importe (`$19.99` → `19,99 €`). Para reducir ruido, opcionalmente comparar primero el valor normalizado; el pseudocódigo fuente usa el texto crudo, por lo que se respeta y se documenta como comportamiento esperado.
- En el motor, un valor que no se entiende tampoco es un cambio con `ANY`: cuenta como lectura fallida (`DEC-065`).

### `PRICE_DROP`

- Requiere que ambos valores sean precios normalizables; si alguno es inválido, no se dispara la alerta y se registra `INVALID_PRICE`. Si el inválido es el nuevo, se conserva `last_value` (DEC-039).
- `precio_nuevo < precio_anterior` estrictamente menor; igual no alerta.
- Una bajada dispara alerta; una subida actualiza `last_value` y `history` sin alerta.

### `STOCK`

`EsEstadoStockDiferente` compara el estado de disponibilidad normalizado, no el texto literal. Se reconocen frases en español, inglés, alemán, francés, italiano, portugués, sueco y neerlandés, con cantidades (`Quantité en stock : 6`). Estados canónicos:

| Estado canónico | Valores de entrada reconocidos (ejemplos) |
|---|---|
| `IN_STOCK` | `in stock`, `available`, `en stock`, `disponible`, `sofort lieferbar`, `true`, `1` |
| `OUT_OF_STOCK` | `out of stock`, `sold out`, `agotado`, `no disponible`, `rupture`, `nicht lieferbar`, `slut i lager`, `Stock: 0`, `false`, `0` |
| `UNKNOWN` | cualquier texto que no se entienda **entero**: `Notificarme cuando esté disponible`, `Disponible en 2 semanas`, `En stock / Agotado`, `Lieferzeit 1-3 Werktage` |

- **Ante la duda, `UNKNOWN`** (DEC-039): es «no lo sé», no un cambio. No avisa, no entra en el historial y conserva `last_value`; se registra `UNKNOWN_STOCK`. Así, el siguiente cambio real sí avisa.
- Solo avisa el paso `IN_STOCK` ↔ `OUT_OF_STOCK`. Si el valor anterior era `UNKNOWN`, se guarda el nuevo sin avisar.
- En Shopify, el estado se deriva de `variant.available` (boolean) → `IN_STOCK` / `OUT_OF_STOCK`.
- Para el selector visual, el texto o atributo capturado se mapea con la tabla anterior; si no se reconoce, se muestra que no se sabe.

### Flujo de evaluación

```text
nuevo = trim(valor_nuevo_raw)
anterior = trim(monitor.last_value)
si nuevo == anterior: no hay cambio (no historial, no alerta)

si hay cambio y la regla es PRICE_DROP o STOCK:
  si nuevo no se entiende: registrar error y terminar (se conserva last_value)
  si anterior no se entendía: guardar nuevo sin notificar

si hay cambio:
  insertar history(monitor_id, nuevo, NOW())
  según alert_rule:
    ANY        -> notificar = (nuevo != anterior)
    PRICE_DROP -> notificar = parse(nuevo) < parse(anterior)
    STOCK      -> notificar = estado(nuevo) != estado(anterior)
  si notificar: construir mensaje y enviar según plan/canales
  actualizar last_value = nuevo
```

## Mensajes de alerta

Plantillas base (los diccionarios contienen las claves; el servidor las resuelve según `users.language`):

**Español (`es`)**

```text
Asunto: Alerta de cambio: {title}

Producto: {title}
Antes: {last_value}
Ahora: {new_value}
Regla: {alert_rule_label}
URL: {url}
Revisado: {recorded_at}
```

**Inglés (`en`)**

```text
Subject: Price alert: {title}

Product: {title}
Before: {last_value}
Now: {new_value}
Rule: {alert_rule_label}
URL: {url}
Checked: {recorded_at}
```

| Regla | Etiqueta `es` | Etiqueta `en` |
|---|---|---|
| `ANY` | Cualquier cambio | Any change |
| `PRICE_DROP` | Bajada de precio | Price drop |
| `STOCK` | Cambio de stock | Stock change |

## Límites y decisiones

- **Limitación de DEC-020:** en monedas con tres decimales (como el dinar kuwaití), `1.299` se lee como 1 299. El MVP no las distingue.
- **Presentación:** en español, espacio para los miles y coma para los decimales (`1 299,50`), para que no se confundan; ver [`09`](09-internacionalizacion.md#formatos-por-locale). El valor normalizado con el que se calcula usa punto decimal y no lleva separador de miles.
- Los precios pueden tener decimales variables por moneda; no se redondea el valor almacenado, solo en la presentación.
- El símbolo de moneda **no** forma parte de la comparación numérica; el MVP asume que un monitor compara la misma tienda/moneda. Cambios de moneda no se detectan (mejora futura).
- Si el selector captura un precio con texto adicional (`Desde 19,99 €`), se lee `19,99` y funciona; si captura varios precios, juntos o separados (`19,9929,99`), el resultado es inválido y se registra error. El selector debe apuntar al precio principal.
- Las funciones viven en `packages/shared/src/pricing/normalize-price.ts` y `packages/shared/src/alerts/evaluate-alert.ts` y deben tener pruebas unitarias exhaustivas (ver [Pruebas y validación](11-pruebas-y-validacion.md)).
