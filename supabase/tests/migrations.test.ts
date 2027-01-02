import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PLAN_LIMITS } from '../../packages/shared/src/index.ts';

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const MIGRATIONS = new URL('../migrations/', import.meta.url);

// `pnpm test` usa PGlite; `pnpm test:db`, el Supabase local. La dirección es
// fija a propósito: las pruebas borran los usuarios y no deben salir del equipo.
const ON_SUPABASE = process.env.MODE === 'supabase';
const connect = (user = 'postgres') =>
  postgres({ host: '127.0.0.1', port: 54322, database: 'postgres', user, password: 'postgres', max: 1, onnotice() {} });

// Lo mínimo que aporta Supabase, con sus permisos por defecto sobre public.
const SUPABASE_STUB = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email varchar, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable
    as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

interface Database {
  exec(sql: string): Promise<unknown>;
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  close(): Promise<void>;
}

function openSupabase(user?: string): Database {
  const sql = connect(user);
  return {
    exec: (text) => sql.unsafe(text),
    query: async <T>(text: string, params: unknown[] = []) => ({
      rows: [...(await sql.unsafe(text, params as postgres.ParameterOrJSON<never>[]))] as T[],
    }),
    close: () => sql.end(),
  };
}

async function openPglite(): Promise<Database> {
  const pglite = new PGlite({ extensions: { pgcrypto } });
  await pglite.exec(SUPABASE_STUB);
  const files = readdirSync(MIGRATIONS).filter((name) => name.endsWith('.sql'));
  for (const name of files.toSorted()) await pglite.exec(readFileSync(new URL(name, MIGRATIONS), 'utf8'));
  return pglite;
}

let db: Database;

const session = (role: 'anon' | 'authenticated' | 'service_role', uid = '') =>
  `reset role; select set_config('request.jwt.claims', '${uid && JSON.stringify({ sub: uid, role })}', false); set role ${role};`;

const as = (...args: Parameters<typeof session>) => db.exec(session(...args));

async function rows<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows;
}

const CREATE = `select * from create_monitor($1, 'Producto', 'ANY', '19.99', true, null, $2)`;

const create = (interval: number | null = null, url = 'https://example.com/p') =>
  rows<{ id: string; interval_hours: number }>(CREATE, [url, interval]);

const setPlan = async (uid: string, plan: string) => {
  await as('service_role');
  await db.query('update users set plan_tier = $1 where id = $2', [plan, uid]);
};

const retryState = () => rows('select failed_attempts, retry_at is null as done from monitors');

const planOfA = () => rows('select plan_tier from users where id = $1', [A]);

const applyEvent = async (id: string, plan: string | null, uid: string | null, email: string | null = null) => {
  const result = await rows<{ result: string }>(
    `select apply_subscription_event($1, 'mor', 'subscription.updated', $2, $3, $4) as result`,
    [id, plan, uid, email],
  );
  return result[0]?.result;
};

beforeAll(async () => {
  db = ON_SUPABASE ? openSupabase() : await openPglite();
  // Otro proyecto podría usar el mismo puerto: sin las tablas de Nylo no se borra nada.
  const [found] = await rows<{ nylo: boolean }>(`select to_regclass('public.monitors') is not null as nylo`);
  if (!found?.nylo) {
    await db.close();
    throw new Error('La base de 127.0.0.1:54322 no tiene las migraciones de Nylo');
  }
}, 60_000);

beforeEach(async () => {
  await db.exec(`
    reset role;
    alter table history drop constraint if exists test_fail;
    alter table users drop constraint if exists test_fail;
    delete from auth.users; delete from webhook_events; delete from waitlist; delete from waitlist_attempts;
    select set_config('request.headers', '', false);
    insert into auth.users (id, email) values ('${A}', 'a@example.com'), ('${B}', 'b@example.com');
  `);
});

afterAll(() => db.close());

describe('alta de monitores', () => {
  it('guarda el monitor y su historial inicial con la frecuencia del plan', async () => {
    await as('authenticated', A);
    const [monitor] = await create();
    expect(monitor?.interval_hours).toBe(24);
    expect(await rows('select value from history where monitor_id = $1', [monitor?.id])).toEqual([{ value: '19.99' }]);
  });

  it('no deja el monitor si falla el historial', async () => {
    await db.exec('alter table history add constraint test_fail check (false) not valid');
    await as('authenticated', A);
    await expect(create()).rejects.toThrow('test_fail');
    expect(await rows('select id from monitors')).toEqual([]);
  });

  it('rechaza datos incompletos y usuarios sin sesión', async () => {
    await as('authenticated', A);
    await expect(create(null, 'javascript:alert(1)')).rejects.toThrow('INVALID_URL');
    await expect(rows(`select create_monitor('https://e.com', 'P', 'ANY', '1')`)).rejects.toThrow('EXTRACTION_FAILED');
    await as('authenticated');
    await expect(create()).rejects.toThrow('UNAUTHORIZED');
    await as('anon');
    await expect(create()).rejects.toThrow('permission denied');
  });
});

describe('selector visual', () => {
  const PICK = `select * from create_monitor($1, 'Ejemplo', 'PRICE_DROP', '19,99 €', false, $2)`;
  const RESELECT = `select status, alert_rule, last_value, css_selector from reselect_monitor($1, $2, $3, $4)`;
  const pick = (selector: string, url = 'https://tienda.test/p') => rows<{ id: string }>(PICK, [url, selector]);

  it('no repite el mismo dato de la misma página, pero sí admite otro', async () => {
    await as('authenticated', A);
    await pick('#precio');
    await expect(pick('#precio')).rejects.toThrow('monitors_no_duplicates_idx');
    await pick('#stock');
    await pick('#precio', 'https://tienda.test/otro');
    await as('authenticated', B);
    await pick('#precio');
  });

  it('rechaza textos desmedidos', async () => {
    await as('authenticated', A);
    await expect(pick('x'.repeat(1001))).rejects.toThrow('monitors_text_length_check');
  });

  it('T-EDGE-03: volver a elegir reactiva el que tenía error y anota el valor nuevo', async () => {
    await as('authenticated', A);
    const [monitor] = await pick('#precio');
    await as('service_role');
    await db.query(`update monitors set status = 'ERROR', failed_attempts = 4 where id = $1`, [monitor?.id]);
    await as('authenticated', A);
    const active = { status: 'ACTIVE', css_selector: '#stock' };
    expect(await rows(RESELECT, [monitor?.id, '#stock', ' En stock ', 'STOCK'])).toEqual([
      { ...active, alert_rule: 'STOCK', last_value: 'En stock' },
    ]);
    await rows(RESELECT, [monitor?.id, '#stock', 'En stock', 'STOCK']);
    expect(await rows('select value from history order by recorded_at')).toEqual([
      { value: '19,99 €' },
      { value: 'En stock' },
    ]);
    expect(await retryState()).toEqual([{ failed_attempts: 0, done: true }]);
  });

  it('volver a elegir respeta la pausa, la cuota y a su dueño', async () => {
    await as('authenticated', A);
    const [monitor] = await pick('#precio');
    await db.query(`update monitors set status = 'PAUSED' where id = $1`, [monitor?.id]);
    expect(await rows(RESELECT, [monitor?.id, '#b', '18 €', 'ANY'])).toMatchObject([{ status: 'PAUSED' }]);
    for (const url of ['1', '2', '3']) await pick('#precio', `https://tienda.test/${url}`);
    await as('service_role');
    await db.query(`update monitors set status = 'ERROR' where id = $1`, [monitor?.id]);
    await as('authenticated', A);
    await expect(rows(RESELECT, [monitor?.id, '#b', '18 €', 'ANY'])).rejects.toThrow('PLAN_LIMIT_REACHED');
    await expect(rows(RESELECT, [monitor?.id, '', '18 €', 'ANY'])).rejects.toThrow('EXTRACTION_FAILED');
    await as('authenticated', B);
    await expect(rows(RESELECT, [monitor?.id, '#b', '18 €', 'ANY'])).rejects.toThrow('MONITOR_NOT_FOUND');
    await as('anon');
    await expect(rows(RESELECT, [monitor?.id, '#b', '18 €', 'ANY'])).rejects.toThrow('permission denied');
  });
});

describe('cuotas', () => {
  it.each(Object.entries(PLAN_LIMITS))('los límites SQL de %s coinciden con packages/shared', async (plan, limits) => {
    expect(await rows('select plan_max_monitors($1) as max, plan_min_interval_hours($1) as min', [plan])).toEqual([
      { max: limits.maxActiveMonitors, min: limits.allowedIntervals[0] },
    ]);
  });

  it.each([
    ['FREE', 3, 6],
    ['PRO', 30, 1],
  ])('%s admite %i activos y rechaza la frecuencia de %i h', async (plan, max, interval) => {
    await setPlan(A, plan);
    await as('authenticated', A);
    await expect(create(interval)).rejects.toThrow('PLAN_INTERVAL_NOT_ALLOWED');
    for (let i = 0; i < max; i++) await create();
    await expect(create()).rejects.toThrow('PLAN_LIMIT_REACHED');
  });

  it('pausar libera un hueco y reanudar lo vuelve a comprobar', async () => {
    await as('authenticated', A);
    const [first] = await create();
    await create();
    await create();
    await db.query(`update monitors set status = 'PAUSED' where id = $1`, [first?.id]);
    await create();
    await expect(db.query(`update monitors set status = 'ACTIVE' where id = $1`, [first?.id])).rejects.toThrow(
      'PLAN_LIMIT_REACHED',
    );
  });

  it('al bajar de plan ajusta la frecuencia, pausa los más antiguos y el motor sigue escribiendo', async () => {
    await setPlan(A, 'PRO');
    await as('authenticated', A);
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) for (const { id } of await create(6)) ids.push(id);
    // PGlite guarda milisegundos: sin fechas distintas, un empate lo decidiría el id aleatorio.
    await as('service_role');
    for (const [day, id] of ids.entries())
      await rows(`update monitors set created_at = timestamptz '2026-01-01' + make_interval(days => $1) where id = $2`, [day, id]);
    await setPlan(A, 'FREE');

    const monitors = await rows<{ id: string; status: string; interval_hours: number }>('select * from monitors');
    expect(monitors).toHaveLength(5);
    expect(monitors.every((monitor) => monitor.interval_hours === 24)).toBe(true);
    const paused = monitors.filter((monitor) => monitor.status === 'PAUSED').map((monitor) => monitor.id);
    expect(new Set(paused)).toEqual(new Set(ids.slice(0, 2)));

    await db.exec(`update monitors set last_value = '18.99', last_checked_at = now()`);
    await db.exec(`update monitors set status = 'ERROR', failed_attempts = 1, retry_at = now()`);
  });
});

describe('reintentos', () => {
  it('conserva los intentos en ERROR y los reinicia al salir', async () => {
    await as('authenticated', A);
    await create();
    await as('service_role');
    await db.exec(`update monitors set status = 'ERROR', failed_attempts = 2, retry_at = now()`);
    expect(await retryState()).toEqual([{ failed_attempts: 2, done: false }]);
    await db.exec(`update monitors set status = 'ACTIVE'`);
    expect(await retryState()).toEqual([{ failed_attempts: 0, done: true }]);
  });
});

interface Claimed {
  id: string;
  attempted_at: string;
  last_value: string;
}

// Como texto: un `Date` perdería los microsegundos.
const claimDue = (limit = 25) =>
  rows<Claimed>('select id, last_value, attempted_at::text from claim_due_monitors($1)', [limit]);

const claimOne = (id: string, uid = A) =>
  rows<Claimed>('select id, last_value, attempted_at::text from claim_monitor($1, $2)', [id, uid]);

const saveReading = async ({ id, attempted_at, last_value }: Claimed, value: string | null = null) =>
  (await rows<{ state: string | null }>('select save_reading($1, $2, null, $3, $4) as state', [id, attempted_at, last_value, value]))[0]
    ?.state;

const saveFailure = async ({ id, attempted_at }: Claimed, { final = false, manual = false } = {}) =>
  (await rows<{ notify: boolean | null }>('select save_failure($1, $2, $3, $4) as notify', [id, attempted_at, final, manual]))[0]
    ?.notify;

/** Deja pasar el tiempo para todos los monitores. */
const wait = (span: string) =>
  db.exec(`update monitors set attempted_at = attempted_at - interval '${span}', retry_at = retry_at - interval '${span}',
    last_checked_at = last_checked_at - interval '${span}'`);

const claimed = async () => {
  const [one] = await claimDue();
  if (!one) throw new Error('no tocaba revisarlo');
  return one;
};

describe('motor de revisión', () => {
  let id: string;
  beforeEach(async () => {
    await as('authenticated', A);
    id = (await create())[0]?.id ?? '';
    await as('service_role');
    await db.exec('update monitors set last_checked_at = null, attempted_at = null');
  });

  it('T-P2-04 y T-P2-05: toma los vencidos una sola vez, y nunca los que están en pausa', async () => {
    expect(await claimDue()).toHaveLength(1);
    expect(await claimDue()).toEqual([]);

    await db.exec(`update monitors set attempted_at = null, last_checked_at = now() - interval '23 hours'`);
    expect(await claimDue()).toEqual([]);
    // El cron no sale siempre en el mismo segundo.
    await db.exec(`update monitors set last_checked_at = now() - interval '23 hours 55 minutes'`);
    expect(await claimDue(0)).toEqual([]);
    expect(await claimDue()).toHaveLength(1);

    await db.exec(`update monitors set status = 'PAUSED', attempted_at = null, last_checked_at = null`);
    expect(await claimDue()).toEqual([]);
  });

  it('T-P2-01 y T-P2-02: sin cambio solo anota la revisión; con cambio, también el valor', async () => {
    const first = await claimed();
    expect(await saveReading(first)).toBe('ACTIVE');
    expect(await rows('select last_value, last_checked_at is not null as checked from monitors')).toEqual([{ last_value: '19.99', checked: true }]);
    expect(await rows('select value from history')).toHaveLength(1);

    await wait('1 day');
    expect(await saveReading(await claimed(), '17.50')).toBe('ACTIVE');
    expect(await rows('select last_value from monitors')).toEqual([{ last_value: '17.50' }]);
    expect(await rows('select value from history order by recorded_at, value desc')).toEqual([{ value: '19.99' }, { value: '17.50' }]);
  });

  it('una lectura que llega tarde no pisa nada', async () => {
    const late = await claimed();
    await wait('11 minutes');
    const current = await claimed();
    expect(await saveReading(late, '1.00')).toBeNull();
    expect(await saveFailure(late)).toBeNull();

    await db.exec(`update monitors set status = 'PAUSED'`);
    expect(await saveReading(current, '1.00')).toBeNull();
    await db.exec(`update monitors set status = 'ACTIVE', css_selector = '.otro'`);
    expect(await saveReading(current, '1.00')).toBeNull();
    await db.exec(`update monitors set css_selector = null, last_value = '18.00'`);
    expect(await saveReading(current, '1.00')).toBeNull();
    expect(await rows('select value from history')).toHaveLength(1);

    await db.exec('delete from monitors');
    expect(await saveReading(current, '1.00')).toBeNull();
    expect(await saveFailure(current)).toBeNull();
    expect(await rows('select id from monitors')).toEqual([]);
  });

  it('T-P2-03, T-P2-06 y T-P2-07: reintenta tres veces, avisa una y conserva el valor', async () => {
    for (const notify of [false, false, false, true]) {
      // oxlint-disable-next-line no-await-in-loop
      expect(await saveFailure(await claimed())).toBe(notify);
      // oxlint-disable-next-line no-await-in-loop
      await wait('1 hour');
    }
    expect(await retryState()).toEqual([{ failed_attempts: 4, done: true }]);
    expect(await claimDue()).toEqual([]);
    expect(await rows('select status, last_value, last_checked_at from monitors')).toEqual([{ status: 'ERROR', last_value: '19.99', last_checked_at: null }]);

    // A mano sí se puede, y no vuelve a avisar.
    const [again] = await claimOne(id);
    expect(again && (await saveFailure(again, { manual: true }))).toBe(false);
    await wait('2 minutes');
    const [good] = await claimOne(id);
    expect(good && (await saveReading(good))).toBe('ACTIVE');
    expect(await retryState()).toEqual([{ failed_attempts: 0, done: true }]);
  });

  it('un fallo sin arreglo avisa a la primera, e insistir a mano no gasta reintentos', async () => {
    await saveFailure(await claimed());
    for (let times = 0; times < 5; times += 1) {
      // oxlint-disable-next-line no-await-in-loop
      await wait('2 minutes');
      // oxlint-disable-next-line no-await-in-loop
      const [one] = await claimOne(id);
      // oxlint-disable-next-line no-await-in-loop
      expect(one && (await saveFailure(one, { manual: true }))).toBe(false);
    }
    expect(await retryState()).toEqual([{ failed_attempts: 1, done: false }]);
    await wait('1 hour');
    expect(await saveFailure(await claimed(), { final: true })).toBe(true);
    expect(await retryState()).toEqual([{ failed_attempts: 2, done: true }]);
  });

  it('al recuperarse sin hueco en el plan guarda la lectura y queda en pausa', async () => {
    await saveFailure(await claimed());
    await as('authenticated', A);
    for (const url of ['https://example.com/2', 'https://example.com/3', 'https://example.com/4']) {
      // oxlint-disable-next-line no-await-in-loop
      await create(null, url);
    }
    await as('service_role');
    await wait('1 hour');
    const mine = (await claimDue()).find((one) => one.id === id);
    expect(mine && (await saveReading(mine, '15.00'))).toBe('PAUSED');
    expect(await rows('select status, last_value, retry_at from monitors where id = $1', [id])).toEqual([{ status: 'PAUSED', last_value: '15.00', retry_at: null }]);
    expect(await rows('select value from history where monitor_id = $1', [id])).toHaveLength(2);
  });

  it('T-EDGE-06: a mano, una vez por minuto y solo lo propio', async () => {
    expect(await claimOne(id)).toHaveLength(1);
    expect(await claimOne(id)).toEqual([]);
    await wait('61 seconds');
    expect(await claimOne(id)).toHaveLength(1);
    await expect(claimOne(id, B)).rejects.toThrow('MONITOR_NOT_FOUND');
    await db.exec(`update monitors set status = 'PAUSED', attempted_at = null`);
    await expect(claimOne(id)).rejects.toThrow('MONITOR_NOT_FOUND');
  });

  it('un cliente no puede usar el motor ni tocar sus marcas', async () => {
    await as('authenticated', A);
    await expect(claimDue()).rejects.toThrow('permission denied');
    await expect(claimOne(id)).rejects.toThrow('permission denied');
    await expect(rows('select save_reading($1, now(), null, $2, $2)', [id, 'x'])).rejects.toThrow('permission denied');
    await expect(rows('select save_failure($1, now(), true, true)', [id])).rejects.toThrow('permission denied');
    await expect(db.exec('update monitors set attempted_at = null')).rejects.toThrow('permission denied');
  });
});

const putPhoto = (photo: string | null) => rows('update monitors set photo = $1 returning photo', [photo]);

describe('permisos', () => {
  it('aísla los datos de cada usuario', async () => {
    await as('authenticated', A);
    await create();
    await as('authenticated', B);
    expect(await rows('select id from monitors')).toEqual([]);
    expect(await rows('select id from history')).toEqual([]);
    expect(await rows('delete from monitors returning id')).toEqual([]);
    expect(await rows(`update monitors set title = 'x' returning id`)).toEqual([]);
  });

  it.each([
    `update users set plan_tier = 'AGENCY'`,
    `update users set email = 'otra@example.com'`,
    `update users set telegram_chat_id = '999'`,
    `update monitors set last_checked_at = null`,
    `update monitors set last_value = '1'`,
    `update monitors set retry_at = now()`,
    `insert into monitors (user_id, url, title, alert_rule, last_value, interval_hours)
       values ('${A}', 'https://e.com', 'x', 'ANY', '1', 24)`,
    `insert into history (monitor_id, value) select id, '1' from monitors`,
    'select * from webhook_events',
    `select apply_subscription_event('e', 'mor', 't', 'PRO', '${A}')`,
  ])('el cliente no puede: %s', async (sql) => {
    await as('authenticated', A);
    await create();
    await expect(db.query(sql)).rejects.toThrow('permission denied');
  });

  it('el cliente puede cambiar su idioma y gestionar sus monitores', async () => {
    await as('authenticated', A);
    await create();
    await db.exec(`update users set language = 'en'`);
    await db.exec(`update monitors set title = 'x', alert_rule = 'STOCK', interval_hours = 24, status = 'PAUSED'`);
    expect(await rows('delete from monitors returning id')).toHaveLength(1);
  });

  it('la foto de un monitor: solo la pone su dueño y solo un JPEG pequeño incrustado', async () => {
    const photo = 'data:image/jpeg;base64,/9j/4AAQ==';
    await as('authenticated', A);
    await create();
    expect(await putPhoto(photo)).toEqual([{ photo }]);
    for (const bad of [
      'https://e.com/a.jpg',
      'data:image/svg+xml;base64,AAAA',
      'data:image/jpeg;base64,AA"><script>',
      '',
      `data:image/jpeg;base64,${'A'.repeat(40_000)}`,
    ]) {
      // Dentro de una misma conexión van en fila.
      // oxlint-disable-next-line no-await-in-loop
      await expect(putPhoto(bad)).rejects.toThrow(/check constraint/);
    }
    await as('authenticated', B);
    expect(await putPhoto(null)).toEqual([]);
    await as('authenticated', A);
    expect(await putPhoto(null)).toEqual([{ photo: null }]);
  });

  it('las políticas resuelven el usuario una vez por consulta', async () => {
    const policies = await rows<{ name: string; rule: string }>(
      `select policyname as name, concat(qual, ' ', with_check) as rule from pg_policies where schemaname = 'public'`,
    );
    expect(policies).toHaveLength(6);
    const perRow = policies.filter(({ rule }) => /auth\.uid\(\)/.test(rule.replace(/\( ?select auth\.uid\(\)/gi, '')));
    expect(perRow).toEqual([]);
  });

  it('todas las funciones fijan su ruta de búsqueda', async () => {
    const mutable = await rows(
      `select proname from pg_proc where pronamespace = 'public'::regnamespace
         and not exists (select 1 from unnest(proconfig) setting where setting like 'search_path=%')
         and not exists (select 1 from pg_depend where objid = pg_proc.oid and deptype = 'e')`,
    );
    expect(mutable).toEqual([]);
  });

  it('el correo se sincroniza desde Auth', async () => {
    await db.exec(`update auth.users set email = 'nuevo@example.com' where id = '${A}'`);
    expect(await rows('select email from users where id = $1', [A])).toEqual([{ email: 'nuevo@example.com' }]);
  });
});

// Días atrás de cada cambio; el valor es el propio número.
const fill = async (...days: number[]) => {
  await as('authenticated', A);
  const [monitor] = await create();
  await as('service_role');
  await db.query('delete from history');
  for (const day of days) {
    await db.query(`insert into history (monitor_id, value, recorded_at) values ($1, $2, now() - make_interval(hours => $3))`, [
      monitor?.id,
      String(day),
      Math.round(day * 24),
    ]);
  }
  await as('authenticated', A);
  return monitor?.id ?? '';
};
const direct = async () => (await rows<{ value: string }>('select value from history order by recorded_at')).map(({ value }) => value);
const visible = async (id: string | null = null, days: number | null = null) =>
  (
    await rows<{ value: string; age: number; carried: boolean }>(
      `select value, carried, round(extract(epoch from now() - recorded_at) / 86400)::int as age
         from monitor_history($1, $2) order by recorded_at`,
      [id, days],
    )
  ).map(({ value, age, carried }) => `${value} hace ${age}${carried ? ' (ya regía)' : ''}`);

describe('historial según el plan', () => {
  it.each(['FREE', 'PRO', 'AGENCY'] as const)('los días de %s coinciden con packages/shared', async (plan) => {
    expect(await rows('select plan_history_days($1) as days', [plan])).toEqual([{ days: PLAN_LIMITS[plan].historyDays }]);
  });

  it('FREE solo lee 30 días, también con una consulta directa', async () => {
    await fill(90, 31, 29, 2);
    expect(await direct()).toEqual(['29', '2']);
    expect(await rows('select count(*)::int as n from history')).toEqual([{ n: 2 }]);
  });

  it('dice qué valor regía al empezar el plazo, sin su fecha real', async () => {
    const id = await fill(90, 50, 2);
    expect(await visible(id)).toEqual(['50 hace 30 (ya regía)', '2 hace 2']);
    expect(await visible(id, 400)).toEqual(['50 hace 30 (ya regía)', '2 hace 2']);
    expect(await visible(id, 1)).toEqual(['2 hace 1 (ya regía)']);
  });

  it('no borra nada: al subir de plan vuelve todo y al bajar se oculta', async () => {
    const id = await fill(90, 50, 2);
    await setPlan(A, 'PRO');
    await as('authenticated', A);
    expect(await direct()).toEqual(['90', '50', '2']);
    expect(await visible(id)).toEqual(['90 hace 90', '50 hace 50', '2 hace 2']);
    expect(await visible(null, 40)).toEqual(['50 hace 40 (ya regía)', '2 hace 2']);
    await setPlan(A, 'FREE');
    await as('authenticated', A);
    expect(await direct()).toEqual(['2']);
    await as('service_role');
    expect(await direct()).toHaveLength(3);
  });

  it('no enseña el historial de otra cuenta, aunque esta sea de pago', async () => {
    const id = await fill(50, 2);
    await setPlan(B, 'AGENCY');
    await as('authenticated', B);
    expect(await direct()).toEqual([]);
    expect(await visible(id)).toEqual([]);
    expect(await visible()).toEqual([]);
  });

  it('sin sesión no hay historial', async () => {
    await fill(2);
    await as('authenticated');
    expect(await direct()).toEqual([]);
    expect(await visible()).toEqual([]);
    await as('anon');
    await expect(db.query('select * from monitor_history()')).rejects.toThrow('permission denied');
  });
});

describe('eventos de suscripción', () => {
  it('aplica cada evento una sola vez', async () => {
    await as('service_role');
    expect(await applyEvent('e1', 'PRO', A)).toBe('APPLIED');
    expect(await applyEvent('e2', 'FREE', null, 'A@example.com')).toBe('APPLIED');
    expect(await applyEvent('e1', 'PRO', A)).toBe('DUPLICATE');
    expect(await planOfA()).toEqual([{ plan_tier: 'FREE' }]);
  });

  it('si falla el cambio de plan, el reintento se procesa', async () => {
    await db.exec(`alter table users add constraint test_fail check (plan_tier <> 'PRO')`);
    await as('service_role');
    await expect(applyEvent('e1', 'PRO', A)).rejects.toThrow('test_fail');
    await db.exec('reset role; alter table users drop constraint test_fail');
    await as('service_role');
    expect(await applyEvent('e1', 'PRO', A)).toBe('APPLIED');
    expect(await planOfA()).toEqual([{ plan_tier: 'PRO' }]);
  });

  it('registra sin procesar los usuarios y planes desconocidos', async () => {
    await as('service_role');
    expect(await applyEvent('e1', 'PRO', null, 'nadie@example.com')).toBe('USER_NOT_FOUND');
    expect(await applyEvent('e2', null, A)).toBe('UNKNOWN_PLAN');
    expect(await rows('select event_id from webhook_events where processed_at is null')).toHaveLength(2);
  });
});

// PGlite solo admite una conexión y no tiene los roles internos de Supabase.
describe.runIf(ON_SUPABASE)('solo en Supabase', () => {
  it('dos altas simultáneas no superan la cuota', async () => {
    await as('authenticated', A);
    await create();
    await create();

    const other = openSupabase();
    try {
      await other.exec(session('authenticated', A));
      await db.exec('begin');
      await create();
      const second = other.query(CREATE, ['https://example.com/p', null]).then(
        () => 'creado',
        (error: Error) => error.message,
      );
      await vi.waitFor(async () => {
        const waiting = await rows(`select 1 from pg_locks where not granted and locktype = 'transactionid'`);
        expect(waiting).toHaveLength(1);
      });
      await db.exec('commit');
      expect(await second).toBe('PLAN_LIMIT_REACHED');
    } finally {
      await db.exec('rollback');
      await other.close();
    }
    expect(await rows('select id from monitors')).toHaveLength(3);
  });

  it('el rol de Auth crea el usuario y sincroniza su correo', async () => {
    const auth = openSupabase('supabase_auth_admin');
    const id = '00000000-0000-0000-0000-00000000000c';
    try {
      await auth.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'c@example.com', '{"language":"en"}')`, [id]);
      await auth.query(`update auth.users set email = 'c2@example.com' where id = $1`, [id]);
    } finally {
      await auth.close();
    }
    expect(await rows('select email, language, plan_tier from users where id = $1', [id])).toEqual([
      { email: 'c2@example.com', language: 'en', plan_tier: 'FREE' },
    ]);
  });
});

const T1 = '10000000-0000-0000-0000-000000000001';
const T2 = '10000000-0000-0000-0000-000000000002';

const join = (email: string, token = T1) => rows('select join_waitlist($1, $2, $3)', [email, 'es', token]);
const addPhone = (token: string, phone: string, consent = true) =>
  rows('select add_waitlist_phone($1, $2, $3)', [token, phone, consent]);
const list = async () => {
  await as('service_role');
  return rows('select email, phone, whatsapp_consent_at is not null as consent from waitlist order by email');
};

describe('lista de espera', () => {
  it('guarda el correo normalizado y avisa si ya estaba', async () => {
    await as('anon');
    expect(await join('  Ana@Example.com ')).toEqual([{ join_waitlist: true }]);
    // Repetir el mismo envío sigue valiendo; uno nuevo con ese correo, no.
    expect(await join('ana@example.com')).toEqual([{ join_waitlist: true }]);
    expect(await join('ana@example.com', T2)).toEqual([{ join_waitlist: false }]);
    expect(await list()).toEqual([{ email: 'ana@example.com', phone: null, consent: false }]);
  });

  it('rechaza un correo mal formado', async () => {
    await as('anon');
    await expect(join('ana@example')).rejects.toThrow(/check constraint/);
  });

  it('no deja leer ni escribir la tabla a un cliente', async () => {
    for (const role of ['anon', 'authenticated'] as const) {
      await as(role, role === 'anon' ? '' : A);
      await expect(rows('select * from waitlist')).rejects.toThrow(/permission denied/);
      await expect(
        rows(`insert into waitlist (email, language, signup_token) values ('x@example.com', 'es', $1)`, [T1]),
      ).rejects.toThrow(/permission denied/);
    }
  });

  it('añade el teléfono con permiso y no lo sobrescribe', async () => {
    await as('anon');
    await join('ana@example.com');
    await addPhone(T1, '+34612345678');
    await addPhone(T1, '+34699999999');
    await join('ana@example.com', T2);
    await addPhone(T2, '+34699999999');
    expect(await list()).toEqual([{ email: 'ana@example.com', phone: '+34612345678', consent: true }]);
  });

  it('limita las altas por hora desde una misma red', async () => {
    const from = (ip: string) => rows(`select set_config('request.headers', $1, false)`, [`{"cf-connecting-ip":"${ip}"}`]);
    await as('anon');
    await from('2001:db8:1:1::1');
    for (let i = 0; i < 30; i++) await join(`p${i}@example.com`);
    // Otra dirección del mismo /64 cuenta igual.
    await from('2001:db8:1:1::2');
    await expect(join('otra@example.com')).rejects.toThrow('RATE_LIMITED');
    await from('203.0.113.7');
    await join('otra@example.com');
    await as('service_role');
    await db.exec(`update waitlist_attempts set created_at = now() - interval '61 minutes'`);
    await as('anon');
    await from('2001:db8:1:1::1');
    await join('luego@example.com');
    await expect(rows('select * from waitlist_attempts')).rejects.toThrow(/permission denied/);
    expect(await list()).toHaveLength(32);
  });

  it('no guarda el teléfono sin permiso, con otro token o mal formado', async () => {
    await as('anon');
    await join('ana@example.com');
    await expect(addPhone(T1, '+34612345678', false)).rejects.toThrow(/CONSENT_REQUIRED/);
    await expect(addPhone(T1, '612345678')).rejects.toThrow(/check constraint/);
    await addPhone(T2, '+34612345678');
    expect(await list()).toEqual([{ email: 'ana@example.com', phone: null, consent: false }]);
  });
});
