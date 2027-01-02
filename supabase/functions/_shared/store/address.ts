// El motor abre direcciones que escribe cualquiera desde dentro de la red de
// Supabase: solo puede salir a páginas públicas.

const PRIVATE_NAME = /(?:^|\.)(?:localhost|local|localdomain|internal|intranet|lan|home|corp|test|invalid|onion)$|\.home\.arpa$/;

/** Una tienda tiene nombre: ni números de IP, ni puertos raros, ni nombres de red interna. */
export function isPublicUrl(raw: string): boolean {
  const url = URL.parse(raw);
  if (!url || !/^https?:$/.test(url.protocol) || url.port || url.username || url.password) return false;
  const host = url.hostname.replace(/\.$/, '');
  return /\.[a-z][a-z\d-]*$/.test(host) && !PRIVATE_NAME.test(host);
}

/** Un nombre público también puede apuntar a una dirección interna. */
export function isPublicAddress(address: string): boolean {
  // En IPv6, lo público de Internet empieza por 2 o 3.
  if (address.includes(':')) return /^[23][\da-f]{3}:/i.test(address) && !/^(?:2002|2001:0{0,4}):/i.test(address);
  const [a = 0, b = 0] = address.split('.').map(Number);
  return !(
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b < 128) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b < 32) ||
    (a === 192 && (b === 168 || b === 0)) ||
    (a === 198 && (b === 18 || b === 19))
  );
}
