import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PLAN_LIMITS } from '../../packages/shared/src/index.ts';

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const MIGRATIONS = new URL('../migrations/', import.meta.url);

// Lo mínimo que aporta Supabase, con sus permisos por defecto sobre public.
const SUPABASE_STUB = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email varchar, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

let db: PGlite;

async function as(role: 'anon' | 'authenticated' | 'service_role', uid = '') {
  await db.exec(`reset role; select set_config('test.uid', '${uid}', false); set role ${role};`);
}

async function rows<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows;
}

const create = (interval: number | null = null, url = 'https://example.com/p') =>
  rows<{ id: string; interval_hours: number }>(
    `select * from create_monitor($1, 'Producto', 'ANY', '19.99', true, null, $2)`,
    [url, interval],
  );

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
  db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(SUPABASE_STUB);
  const files = readdirSync(MIGRATIONS).filter((name) => name.endsWith('.sql'));
  for (const name of files.toSorted()) await db.exec(readFileSync(new URL(name, MIGRATIONS), 'utf8'));
}, 60_000);

beforeEach(async () => {
  await db.exec(`
    reset role;
    alter table history drop constraint if exists test_fail;
    alter table users drop constraint if exists test_fail;
    delete from auth.users; delete from webhook_events;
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

  it('el correo se sincroniza desde Auth', async () => {
    await db.exec(`update auth.users set email = 'nuevo@example.com' where id = '${A}'`);
    expect(await rows('select email from users where id = $1', [A])).toEqual([{ email: 'nuevo@example.com' }]);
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
