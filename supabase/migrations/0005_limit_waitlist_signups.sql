-- Freno a los envíos masivos en la lista de espera (DEC-032): 30 altas por hora
-- desde una misma red. Guarda la dirección solo mientras cuenta.
create table public.waitlist_attempts (
  id bigint generated always as identity primary key,
  network cidr not null,
  created_at timestamptz not null default now()
);

create index waitlist_attempts_network_idx on public.waitlist_attempts (network, created_at);

alter table public.waitlist_attempts enable row level security;
revoke all on public.waitlist_attempts from anon, authenticated;
grant all on public.waitlist_attempts to service_role;

create or replace function public.join_waitlist(p_email text, p_language text, p_token uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- La escribe Cloudflare, por delante de Supabase; x-forwarded-for la puede
  -- falsificar quien llama. Sin cabecera (en local) no se limita.
  v_ip inet := nullif(current_setting('request.headers', true), '')::jsonb ->> 'cf-connecting-ip';
  v_network cidr;
begin
  if v_ip is not null then
    -- En IPv6 cada conexión suele tener un /64 entero.
    v_network := network(set_masklen(v_ip, case family(v_ip) when 6 then 64 else 32 end));
    -- Pone en fila las altas simultáneas de la misma red.
    perform pg_advisory_xact_lock(hashtextextended(v_network::text, 0));

    if (
      select count(*) from public.waitlist_attempts a
      where a.network = v_network and a.created_at > now() - interval '1 hour'
    ) >= 30 then
      -- PostgREST convierte PT429 en una respuesta 429.
      raise exception 'RATE_LIMITED' using errcode = 'PT429';
    end if;

    insert into public.waitlist_attempts (network) values (v_network);
  end if;

  insert into public.waitlist (email, language, signup_token)
  values (lower(btrim(p_email)), p_language, p_token)
  on conflict (email) do update set signup_token = excluded.signup_token
    where public.waitlist.phone is null;
end;
$$;

-- Cada hora borra las direcciones que ya no cuentan. PGlite no tiene pg_cron.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule(
      'waitlist-attempts-cleanup',
      '7 * * * *',
      $job$delete from public.waitlist_attempts where created_at < now() - interval '1 hour'$job$
    );
  end if;
end;
$$;
