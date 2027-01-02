import { describe, expect, it } from 'vitest';
import { isPlainSelector } from '../../packages/shared/src/index.ts';
import { buildMessage, type Notice } from '../functions/_shared/alerts/message.ts';
import en from '../functions/_shared/i18n/en.json' with { type: 'json' };
import es from '../functions/_shared/i18n/es.json' with { type: 'json' };
import { isPublicAddress, isPublicUrl } from '../functions/_shared/store/address.ts';
import { isAllowed } from '../functions/_shared/store/robots.ts';
import type { Claimed, Database, Recipient } from '../functions/check-monitors/database.ts';
import { createHandler, type Service } from '../functions/check-monitors/handler.ts';

// Tiendas y personas de ejemplo: ninguna prueba sale a la red.
const URL_A = 'https://tienda-ejemplo.com/p/1';
const ROBOTS = 'https://tienda-ejemplo.com/robots.txt';
const ID = '00000000-0000-4000-8000-000000000001';
const USER = '00000000-0000-4000-8000-00000000000a';
const SECRET = 'secreto-de-prueba';

const monitor = (more: Partial<Claimed> = {}): Claimed => ({
  id: ID,
  user_id: USER,
  url: URL_A,
  title: 'Ejemplo: teclado',
  is_shopify: false,
  css_selector: '#price',
  alert_rule: 'PRICE_DROP',
  last_value: '19,99 €',
  attempted_at: '2027-01-02T10:00:00.123456+00:00',
  ...more,
});

const html = (body: string, head = '') => `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;
const price = (value: string) => html(`<p id="price">${value}</p>`);
const page = (body: string | Uint8Array<ArrayBuffer>, type = 'text/html; charset=utf-8', status = 200) =>
  new Response(body, { status, headers: { 'content-type': type } });
const redirect = (location: string) => new Response(null, { status: 302, headers: { location } });

interface Options {
  due?: Claimed[];
  pages?: Record<string, () => Response | Promise<Response>>;
  person?: Partial<Recipient>;
  /** Lo que responden Resend y Telegram, en orden; después, 200. */
  providers?: number[];
  addresses?: string[];
  service?: Partial<Service>;
  one?: Claimed | 'wait' | null;
  saved?: 'ACTIVE' | 'PAUSED' | null;
  givesUp?: boolean | null;
  timeoutMs?: number;
  pauseMs?: number;
}

/** El motor entero con una base, unas tiendas y unos proveedores de mentira. */
function setup({
  due = [monitor()],
  pages = {},
  person = {},
  providers = [],
  addresses = ['93.184.216.34'],
  service = {},
  one = monitor(),
  saved = 'ACTIVE',
  givesUp = false,
  timeoutMs = 500,
  pauseMs = 0,
}: Options) {
  const visits: string[] = [];
  const robots: string[] = [];
  const times: number[] = [];
  const sent: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] = [];
  const logs: Record<string, unknown>[] = [];
  const readings: [string, string | null][] = [];
  const failures: [string, boolean, boolean][] = [];
  const work: Promise<unknown>[] = [];
  const queue = [...due];

  const database: Database = {
    claimDue: async (limit) => queue.splice(0, limit),
    claimOne: async () => one,
    saveReading: async ({ id }, value) => (readings.push([id, value]), saved),
    saveFailure: async ({ id }, final, manual) => (failures.push([id, final, manual]), givesUp),
    recipient: async () => ({ email: 'ana@ejemplo.test', language: 'es', plan_tier: 'FREE', telegram_chat_id: null, ...person }),
  };
  const shop = (async (url: string, init?: RequestInit) => {
    if (url.endsWith('/robots.txt')) {
      robots.push(url);
    } else {
      visits.push(url);
      times.push(performance.now());
    }
    const signal = init?.signal;
    return Promise.race([
      pages[url]?.() ?? page('', undefined, 404),
      new Promise<never>((_, reject) => signal?.addEventListener('abort', () => reject(new Error('abort')))),
    ]);
  }) as typeof fetch;
  const provider = (async (url: string, init: RequestInit) => {
    sent.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(init.body as string) as Record<string, unknown> });
    return new Response(null, { status: providers.shift() ?? 200 });
  }) as unknown as typeof fetch;

  let batches = 0;
  const handler = createHandler({
    engine: {
      database,
      network: { fetch: shop, resolve: async () => addresses, timeoutMs },
      channels: { fetch: provider, resendKey: 're_prueba', emailFrom: 'Nylo <a@ejemplo.test>', telegramToken: '1:prueba', pauseMs: 0 },
      panelUrl: 'https://panel.ejemplo.test/',
      pauseMs,
      later: (promise) => void work.push(promise),
      log: (entry) => void logs.push(entry),
    },
    userId: async (token) => (token === 'sesion' ? USER : null),
    cronSecret: SECRET,
    batchSize: 5,
    next: async () => (batches += 1),
    ...service,
  });
  const settle = async () => {
    for (const promise of work) {
      // Un aviso puede añadir trabajo nuevo a la lista mientras se espera.
      // oxlint-disable-next-line no-await-in-loop
      await promise;
    }
  };
  const call = async (headers: Record<string, string>, body?: unknown, method = 'POST') => {
    const response = await handler(
      new Request('https://funciones.ejemplo.test/check-monitors', { method, headers, ...(body !== undefined && { body: JSON.stringify(body) }) }),
    );
    await settle();
    return response;
  };
  return {
    visits,
    robots,
    times,
    sent,
    logs,
    readings,
    failures,
    call,
    batches: () => batches,
    cron: () => call({ 'x-cron-secret': SECRET }),
    manual: async () => (await call({ authorization: 'Bearer sesion' }, { monitor_id: ID })).json() as Promise<unknown>,
    codes: () => logs.flatMap(({ error_code }) => (error_code ? [error_code] : [])),
  };
}

const EMAIL = 'https://api.resend.com/emails';
const TELEGRAM = 'https://api.telegram.org/bot1:prueba/sendMessage';

describe('quién puede llamar', () => {
  it('sin secreto ni sesión válidos no se lee nada', async () => {
    const test = setup({});
    expect((await test.call({})).status).toBe(401);
    expect((await test.call({ 'x-cron-secret': 'otro' })).status).toBe(401);
    expect((await test.call({ 'x-cron-secret': '' })).status).toBe(401);
    expect((await test.call({ authorization: 'Bearer falsa' }, { monitor_id: ID })).status).toBe(401);
    expect((await test.call({ authorization: 'Bearer sesion' }, { monitor_id: 'x' })).status).toBe(400);
    expect((await test.call({}, undefined, 'GET')).status).toBe(405);
    expect((await test.call({}, undefined, 'OPTIONS')).status).toBe(204);
    expect(test.visits).toEqual([]);
  });

  it('sin CRON_SECRET configurado, ni un secreto vacío entra', async () => {
    const test = setup({ service: { cronSecret: undefined } });
    expect((await test.call({ 'x-cron-secret': '' })).status).toBe(401);
    expect((await test.call({ 'x-cron-secret': 'undefined' })).status).toBe(401);
  });
});

describe('revisión programada', () => {
  it('T-P2-01: sin cambio no avisa', async () => {
    const test = setup({ pages: { [URL_A]: () => page(price('19,99 €')) } });
    expect((await test.cron()).status).toBe(202);
    expect(test.readings).toEqual([[ID, null]]);
    expect(test.sent).toEqual([]);
  });

  it('T-P2-02 y T-P3-03: una bajada se guarda y se avisa por correo, sin repetirlo', async () => {
    const test = setup({ pages: { [URL_A]: () => page(price('17,50 €')) }, person: { plan_tier: 'PRO' } });
    await test.cron();
    expect(test.readings).toEqual([[ID, '17,50 €']]);
    expect(test.sent.map(({ url }) => url)).toEqual([EMAIL]);
    expect(test.sent[0]?.body).toMatchObject({ to: ['ana@ejemplo.test'], subject: 'Alerta de cambio: Ejemplo: teclado' });
    expect(test.sent[0]?.headers['idempotency-key']).toBe(`${ID}/2027-01-02T10:00:00.123456+00:00`);
  });

  it('una subida se guarda sin avisar', async () => {
    const test = setup({ pages: { [URL_A]: () => page(price('25,00 €')) } });
    await test.cron();
    expect(test.readings).toEqual([[ID, '25,00 €']]);
    expect(test.sent).toEqual([]);
  });

  it.each([
    ['T-P3-01: Pro con Telegram', 'PRO', '77', [EMAIL, TELEGRAM]],
    ['T-P3-02: FREE con Telegram', 'FREE', '77', [EMAIL]],
  ])('%s', async (_, plan_tier, telegram_chat_id, expected) => {
    const test = setup({ pages: { [URL_A]: () => page(price('9 €')) }, person: { plan_tier, telegram_chat_id, language: 'en' } });
    await test.cron();
    expect(test.sent.map(({ url }) => url).toSorted()).toEqual(expected);
    const email = test.sent.find(({ url }) => url === EMAIL);
    expect(email?.body['subject']).toBe('Price alert: Ejemplo: teclado');
  });

  it('T-P3-04: si el correo falla, el valor ya está guardado y queda anotado', async () => {
    const rejected = setup({ pages: { [URL_A]: () => page(price('9 €')) }, providers: [403] });
    await rejected.cron();
    expect(rejected.readings).toHaveLength(1);
    expect(rejected.sent).toHaveLength(1);
    expect(rejected.logs).toContainEqual({ event: 'alert', monitor_id: ID, user_id: USER, email: 'HTTP_403' });

    const unstable = setup({ pages: { [URL_A]: () => page(price('9 €')) }, providers: [500, 429] });
    await unstable.cron();
    expect(unstable.sent).toHaveLength(3);
    expect(unstable.logs).toContainEqual({ event: 'alert', monitor_id: ID, user_id: USER, email: 'SENT' });
  });

  it('un monitor que falla no detiene a los demás', async () => {
    const other = { ...monitor(), id: ID.replace(/1$/, '2'), url: 'https://otra-ejemplo.com/p/2' };
    const test = setup({ due: [monitor(), other], pages: { [other.url]: () => page(price('19,99 €')) } });
    await test.cron();
    expect(test.failures).toEqual([[ID, false, false]]);
    expect(test.readings).toEqual([[other.id, null]]);
  });

  it('abre una vez la página que vigilan varios, y pide otro lote si salió lleno', async () => {
    const many = Array.from({ length: 5 }, (_, index) => monitor({ id: ID.replace(/1$/, String(index)) }));
    const test = setup({ due: many, pages: { [URL_A]: () => page(price('19,99 €')) } });
    await test.cron();
    expect(test.visits).toEqual([URL_A]);
    expect(test.robots).toEqual([ROBOTS]);
    expect(test.readings).toHaveLength(5);
    expect(test.batches()).toBe(1);
    await test.cron();
    expect(test.batches()).toBe(1);
  });

  it('nunca abre dos páginas seguidas de la misma tienda, tampoco entre lotes', async () => {
    const urls = Array.from({ length: 7 }, (_, index) => `https://tienda-ejemplo.com/p/${index}`);
    const pages = Object.fromEntries(urls.map((url) => [url, () => page(price('19,99 €'))]));
    const following: Promise<unknown>[] = [];
    const next = async () => void following.push(test.cron());
    const test = setup({ due: urls.map((url) => monitor({ url })), pages, pauseMs: 40, service: { next } });
    await test.cron();
    await Promise.all(following);
    expect(test.visits).toEqual(urls);
    const gaps = test.times.slice(1).map((time, index) => time - (test.times[index] ?? 0));
    expect(Math.min(...gaps)).toBeGreaterThan(30);
  });

  it('T-EDGE-07: si ya no existe o cambió mientras se leía, no avisa', async () => {
    const test = setup({ pages: { [URL_A]: () => page(price('9 €')) }, saved: null });
    await test.cron();
    expect(test.sent).toEqual([]);
  });

  it('T-P2-07: al rendirse avisa de que ya no puede leerlo', async () => {
    const test = setup({ givesUp: true });
    await test.cron();
    expect(test.sent.map(({ body }) => body['subject'])).toEqual(['No podemos leer: Ejemplo: teclado']);
  });
});

/** Revisa uno que debe fallar sin guardar ni avisar, y dice por qué. */
const failing = async (options: Options, due: Partial<Claimed> = {}) => {
  const test = setup({ ...options, due: [monitor(due)] });
  await test.cron();
  expect(test.readings).toEqual([]);
  expect(test.sent).toEqual([]);
  return { code: test.codes()[0], final: test.failures[0]?.[1], visits: test.visits, robots: test.robots };
};

describe('qué se lee de una tienda', () => {
  it.each([
    ['HTTP_403', () => page('', undefined, 403)],
    ['NOT_HTML', () => page('{}', 'application/json')],
    ['VALUE_NOT_FOUND', () => page(html('<p>Otra cosa</p>'))],
    ['VALUE_NOT_FOUND', () => page(price(' '))],
    ['VALUE_NOT_CLEAR', () => page(price('Consultar'))],
    ['VALUE_NOT_CLEAR', () => page(price('15<sup>99</sup>'))],
    ['SEVERAL_VALUES', () => page(html('<p id="price">19 €</p><p id="price">9 €</p>'))],
    ['CURRENCY_CHANGED', () => page(price('$9.99'))],
    ['PAGE_TOO_BIG', () => page('x'.repeat(3_000_001))],
    ['NETWORK', () => Promise.reject(new TypeError('sin red'))],
    ['TIMEOUT', () => new Promise<Response>(() => undefined)],
    ['PRODUCT_GONE', () => redirect('/')],
    ['TOO_MANY_REDIRECTS', () => redirect(URL_A)],
  ])('%s: conserva el último valor y lo reintenta', async (code, answer) => {
    const pages = { [URL_A]: answer, 'https://tienda-ejemplo.com/': () => page(price('5 €')) };
    expect(await failing({ pages, timeoutMs: 50 })).toMatchObject({ code, final: false });
  });

  it('una tienda Shopify no recibe ninguna petición, y si resulta serlo, ni una más', async () => {
    const final = { code: 'SHOPIFY_NOT_ALLOWED', final: true };
    expect(await failing({}, { is_shopify: true })).toEqual({ ...final, visits: [], robots: [] });
    expect(await failing({}, { url: 'https://x.myshopify.com/products/a' })).toEqual({ ...final, visits: [], robots: [] });
    const pages = { [URL_A]: () => page(html('<p id="price">9 €</p>', '<script src="https://cdn.shopify.com/a.js"></script>')) };
    expect(await failing({ pages })).toMatchObject(final);
  });

  it.each(['http://localhost/p', 'http://127.0.0.1/p', 'http://[::1]/p', 'http://2130706433/p', 'https://tienda.com:8443/p', 'http://kong.internal/p', 'file:///etc/passwd'])(
    'no abre %s',
    async (url) => {
      expect(await failing({}, { url })).toEqual({ code: 'ADDRESS_NOT_ALLOWED', final: true, visits: [], robots: [] });
    },
  );

  it('tampoco llega a la red interna por una redirección o por el DNS', async () => {
    const pages = { [URL_A]: () => redirect('http://169.254.169.254/latest/meta-data') };
    expect(await failing({ pages })).toEqual({ code: 'ADDRESS_NOT_ALLOWED', final: true, visits: [URL_A], robots: [ROBOTS] });
    expect(await failing({ addresses: ['93.184.216.34', '10.0.0.5'] })).toMatchObject({ code: 'ADDRESS_NOT_ALLOWED', visits: [], robots: [] });
  });

  it('sigue una redirección normal y entiende otra codificación', async () => {
    const latin = new Uint8Array([...new TextEncoder().encode('<p id="price">17,50 '), 0x80, ...new TextEncoder().encode('</p>')]);
    const moved = 'https://www.tienda-ejemplo.com/p/1';
    const test = setup({ pages: { [URL_A]: () => redirect(moved), [moved]: () => page(latin, 'text/html; charset=windows-1252') } });
    await test.cron();
    expect(test.readings).toEqual([[ID, '17,50 €']]);
  });
});

const rules = (text: string) => () => page(text, 'text/plain');
const ok = () => page(price('19,99 €'));

describe('robots.txt', () => {
  it('T-EDGE-11: si la tienda no lo permite, no abre la página, no insiste y dice por qué', async () => {
    const options = { pages: { [ROBOTS]: rules('User-agent: *\nDisallow: /p/'), [URL_A]: ok }, givesUp: true };
    const test = setup(options);
    await test.cron();
    expect(test.visits).toEqual([]);
    expect(test.failures).toEqual([[ID, true, false]]);
    expect(test.sent[0]?.body['text']).toContain(es['failure.blocked']);
    expect(await setup(options).manual()).toEqual({ result: 'blocked' });
  });

  it.each([404, 403])('con un %i no hay límites', async (status) => {
    const test = setup({ pages: { [ROBOTS]: () => page('', undefined, status), [URL_A]: ok } });
    await test.cron();
    expect(test.readings).toEqual([[ID, null]]);
  });

  it.each([
    ['ROBOTS_HTTP_503', () => page('', undefined, 503)],
    ['ROBOTS_HTTP_429', () => page('', undefined, 429)],
    ['NETWORK', () => Promise.reject(new TypeError('sin red'))],
    ['TIMEOUT', () => new Promise<Response>(() => undefined)],
  ])('%s: sin saber qué permite, no lee y lo reintenta', async (code, answer) => {
    expect(await failing({ pages: { [ROBOTS]: answer, [URL_A]: ok }, timeoutMs: 50 })).toMatchObject({ code, final: false, visits: [] });
  });

  it('una redirección a otra tienda se rige por las reglas de la otra', async () => {
    const pages = {
      [URL_A]: () => redirect('https://otra-ejemplo.com/p/1'),
      'https://otra-ejemplo.com/robots.txt': rules('User-agent: NyloBot\nDisallow: /'),
      'https://otra-ejemplo.com/p/1': ok,
    };
    expect(await failing({ pages })).toMatchObject({ code: 'ROBOTS_NOT_ALLOWED', visits: [URL_A] });
  });

  it.each([
    ['', '/p', true],
    ['<html>No existe</html>', '/p', true],
    ['User-agent: *\nDisallow:', '/p', true],
    ['User-agent: *\nDisallow: /', '/p', false],
    ['User-agent: otro\nDisallow: /', '/p', true],
    // Las reglas con nombre sustituyen a las generales.
    ['User-agent: *\nDisallow: /\n\nUser-agent: nylobot/1.0\nDisallow: /cart', '/p', true],
    ['User-agent: NyloBot\nDisallow: /p\nUser-agent: *\nAllow: /', '/p', false],
    ['User-agent: NyloBot\n\nUser-agent: otro\nDisallow: /p # comentario', '/p', false],
    ['User-agent: *\nDisallow: /a\nUser-agent: otro\nDisallow: /\nUser-agent: *\nDisallow: /p', '/p', false],
    // Gana la más larga y, si empatan, la que permite.
    ['User-agent: *\nDisallow: /\nAllow: /p/', '/p/1', true],
    ['User-agent: *\nAllow: /p\nDisallow: /p', '/p', true],
    ['User-agent: *\nDisallow: /*?sort=', '/p?a=1&sort=2', true],
    ['User-agent: *\nDisallow: /*sort=', '/p?a=1&sort=2', false],
    ['User-agent: *\nDisallow: /*.php$', '/p.php', false],
    ['User-agent: *\nDisallow: /*.php$', '/p.php?a=1', true],
    ['User-agent: *\nDisallow: /p$', '/p/1', true],
    ['User-agent: *\nDisallow: /p$', '/p', false],
    ['User-agent: *\nDisallow: /ab*ba$', '/aba', true],
    ['User-agent: *\r\nDisallow: /café', '/caf%c3%a9/1', false],
    ['User-agent: *\nDisallow: /\uD800p', '/p', false],
    ['User-agent: *\nDisallow: /%7Eana', '/~ana', false],
    ['User-agent: *\nDisallow: /P', '/p', true],
  ])('%j con %s → %s', (text, path, expected) => {
    expect(isAllowed(text, `https://tienda-ejemplo.com${path}`)).toBe(expected);
  });
});

describe('revisar ahora', () => {
  it('T-EDGE-06 y RF-04: dice cómo fue', async () => {
    const pages = { [URL_A]: () => page(price('19,99 €')) };
    expect(await setup({ pages }).manual()).toEqual({ result: 'ok' });
    expect(await setup({ pages, saved: 'PAUSED' }).manual()).toEqual({ result: 'paused' });
    expect(await setup({ one: 'wait' }).manual()).toEqual({ result: 'wait' });
    expect(await setup({ one: null }).manual()).toEqual({ error: 'MONITOR_NOT_FOUND' });
    const broken = setup({});
    expect(await broken.manual()).toEqual({ result: 'failed' });
    expect(broken.failures).toEqual([[ID, false, true]]);
  });
});

describe('direcciones', () => {
  it.each(['https://tienda.com/p?a=1', 'http://xn--caf-dma.es/p', 'https://a.b.co.uk./p'])('%s es pública', (url) => {
    expect(isPublicUrl(url)).toBe(true);
  });
  it.each(['https://u:p@tienda.com', 'https://intranet/p', 'https://a.local', 'no es una dirección'])('%s no lo es', (url) => {
    expect(isPublicUrl(url)).toBe(false);
  });
  it.each([
    ['8.8.8.8', true],
    ['172.32.0.1', true],
    ['172.16.0.1', false],
    ['100.64.0.1', false],
    ['192.168.1.1', false],
    ['2606:4700::1111', true],
    ['::1', false],
    ['::ffff:10.0.0.1', false],
    ['fd00::1', false],
    ['2002:a00:1::', false],
  ])('%s → %s', (address, expected) => {
    expect(isPublicAddress(address)).toBe(expected);
  });
});

describe('selectores', () => {
  it.each(['', ' ', 'a a a', ':has(a)', 'p:not(p)', '*', 'a, b', 'a ~ b', 'p:nth-child(2n+1)', `p${' > p'.repeat(300)}`])('rechaza %j', (selector) => {
    expect(isPlainSelector(selector)).toBe(false);
  });
});

describe('mensajes', () => {
  const notice: Notice = {
    title: '<b>Ejemplo</b>\n$& "K2"',
    url: 'https://tienda-ejemplo.com/p?a=1&b=2',
    rule: 'PRICE_DROP',
    previous: 'PVP:\n1.299,50 €',
    next: '999 €',
    blocked: false,
    at: new Date('2027-01-02T10:00:00Z'),
    panelUrl: 'https://panel.ejemplo.test/monitors/1',
  };

  it('lleva el nombre, los dos valores y la dirección, en el idioma de la persona', () => {
    const { subject, text } = buildMessage(notice, 'es');
    expect(subject).toBe('Alerta de cambio: <b>Ejemplo</b> $& "K2"');
    expect(text.replaceAll(/[\u00A0\u202F]/g, ' ')).toBe(
      [
        'Producto: <b>Ejemplo</b> $& "K2"',
        'Antes: 1 299,50 €',
        'Ahora: 999 €',
        'Regla: Bajada de precio',
        'URL: https://tienda-ejemplo.com/p?a=1&b=2',
        'Revisado: 2 de enero de 2027 a las 10:00 UTC',
        'Ver el historial: https://panel.ejemplo.test/monitors/1',
      ].join('\n'),
    );
    expect(buildMessage({ ...notice, rule: 'STOCK', previous: 'En stock', next: 'Agotado' }, 'en').text).toContain('Now: Out of stock');
  });

  it('lo que viene de la tienda no puede colar HTML', () => {
    const { html: body } = buildMessage({ ...notice, rule: 'ANY', next: '<img src=x onerror=alert(1)>' }, 'es');
    expect(body).not.toMatch(/<b>|<img/);
  });

  it('tiene los mismos textos en los dos idiomas', () => {
    expect(Object.keys(en)).toEqual(Object.keys(es));
    for (const key of Object.keys(es) as (keyof typeof es)[]) expect(en[key].match(/\{\w+\}/g)).toEqual(es[key].match(/\{\w+\}/g));
  });
});
