import { isShopifyHost } from '../../../../packages/shared/src/index.ts';
import { isPublicAddress, isPublicUrl } from './address.ts';
import { isAllowed } from './robots.ts';

/** Por qué no se pudo leer. Con `final`, volver a intentarlo no serviría de nada. */
export class ReadError extends Error {
  readonly code: string;
  readonly final: boolean;
  constructor(code: string, final = false) {
    super(code);
    this.name = 'ReadError';
    this.code = code;
    this.final = final;
  }
}

export interface Network {
  fetch: typeof fetch;
  /** Las IP de un nombre; vacío si no se pueden consultar. */
  resolve(host: string): Promise<string[]>;
  timeoutMs: number;
}

// Nylo se presenta con su nombre: una tienda que no lo quiera puede rechazarlo.
const USER_AGENT = 'NyloBot/1.0 (+https://nylo.vercel.app)';
const MAX_BYTES = 3_000_000;
const MAX_REDIRECTS = 5;

async function readBody(response: Response): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  // Se corta al pasarse: `content-length` puede faltar o mentir.
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BYTES) throw new ReadError('PAGE_TOO_BIG');
    chunks.push(chunk);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

/** Con otra codificación, «€» se perdería y con ella la moneda. */
function decode(body: Uint8Array, contentType: string): string {
  const head = new TextDecoder('latin1').decode(body.subarray(0, 2048));
  const charset = /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1];
  try {
    return new TextDecoder(charset ?? 'utf-8').decode(body);
  } catch {
    return new TextDecoder().decode(body);
  }
}

async function assertAllowed(url: string, network: Network): Promise<void> {
  if (!isPublicUrl(url)) throw new ReadError('ADDRESS_NOT_ALLOWED', true);
  const { hostname } = new URL(url);
  if (isShopifyHost(hostname)) throw new ReadError('SHOPIFY_NOT_ALLOWED', true);
  const addresses = await network.resolve(hostname);
  if (!addresses.every(isPublicAddress)) throw new ReadError('ADDRESS_NOT_ALLOWED', true);
}

/** Abre una dirección y sigue sus redirecciones, comprobando cada salto antes de darlo. */
async function open(url: string, accept: string, network: Network, signal: AbortSignal, check: (url: string) => Promise<void>) {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    // oxlint-disable-next-line no-await-in-loop
    await check(current);
    // oxlint-disable-next-line no-await-in-loop
    const response = await network.fetch(current, {
      headers: { 'user-agent': USER_AGENT, accept },
      redirect: 'manual',
      signal,
    });
    const location = response.headers.get('location');
    if (response.status < 300 || response.status >= 400 || !location) return { response, url: current };
    // oxlint-disable-next-line no-await-in-loop
    await response.body?.cancel();
    current = URL.parse(location, current)?.href ?? '';
  }
  throw new ReadError('TOO_MANY_REDIRECTS');
}

/** El `robots.txt` de cada tienda ya consultado: se pide una vez por lote. */
export type Robots = Map<string, Promise<string>>;

/** Sin archivo no hay límites. Si la tienda falla al darlo, no se sabe qué permite y no se lee. */
async function fetchRobots(origin: string, network: Network, signal: AbortSignal): Promise<string> {
  const { response } = await open(`${origin}/robots.txt`, 'text/plain', network, signal, (url) => assertAllowed(url, network));
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status >= 400 && response.status < 500 && response.status !== 429) return '';
    throw new ReadError(`ROBOTS_HTTP_${response.status}`);
  }
  return new TextDecoder().decode(await readBody(response));
}

/** El HTML de una página pública que la tienda deja leer a los robots. */
export async function fetchPage(url: string, network: Network, robots: Robots = new Map()): Promise<string> {
  const signal = AbortSignal.timeout(network.timeoutMs);
  try {
    const { response, url: final } = await open(url, 'text/html,application/xhtml+xml', network, signal, async (next) => {
      await assertAllowed(next, network);
      const { origin } = new URL(next);
      const rules = robots.get(origin) ?? fetchRobots(origin, network, signal);
      robots.set(origin, rules);
      if (!isAllowed(await rules, next)) throw new ReadError('ROBOTS_NOT_ALLOWED', true);
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new ReadError(`HTTP_${response.status}`);
    }
    // Muchas tiendas mandan a la portada lo que ya no venden: ese precio es de otra cosa.
    if (new URL(final).pathname === '/' && new URL(url).pathname !== '/') throw new ReadError('PRODUCT_GONE');
    const contentType = response.headers.get('content-type') ?? '';
    if (!/html/i.test(contentType)) throw new ReadError('NOT_HTML');
    return decode(await readBody(response), contentType);
  } catch (error) {
    if (error instanceof ReadError) throw error;
    throw new ReadError(signal.aborted ? 'TIMEOUT' : 'NETWORK');
  }
}
