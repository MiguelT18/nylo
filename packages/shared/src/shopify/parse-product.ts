export interface ShopifyProduct {
  title: string;
  /** Decimal con punto, tal como lo da el JSON. */
  price: string;
  /** `null` si la tienda no publica la disponibilidad. */
  available: boolean | null;
  variantId: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Lee la variante principal (la primera). Devuelve `null` si no es un producto de Shopify. */
export function parseShopifyProduct(json: unknown): ShopifyProduct | null {
  const product = isRecord(json) ? json['product'] : null;
  if (!isRecord(product) || !Array.isArray(product['variants'])) return null;

  const title = product['title'];
  const variant: unknown = product['variants'][0];
  if (typeof title !== 'string' || title.trim() === '' || !isRecord(variant)) return null;

  const { id, price, available } = variant;
  if (typeof id !== 'number' && typeof id !== 'string') return null;
  if (typeof price !== 'string' || !/^\d+(?:\.\d+)?$/.test(price)) return null;

  return {
    title: title.trim(),
    price,
    available: typeof available === 'boolean' ? available : null,
    variantId: String(id),
  };
}
