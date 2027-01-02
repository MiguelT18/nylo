// Shopify pide permiso para leer sus tiendas: hasta tenerlo, no se vigilan.

export const isShopifyHost = (host: string): boolean => /(?:^|\.)myshopify\.com$/.test(host);

/** Lo que delata a una tienda Shopify con dominio propio. */
export const SHOPIFY_MARKERS =
  '#shopify-features, meta[name^="shopify-"], script[src*="cdn.shopify.com"], link[href*="cdn.shopify.com"], script[src*="/cdn/shop/"], link[href*="/cdn/shop/"]';
