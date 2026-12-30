create extension if not exists pgcrypto;

create type public.plan_tier as enum ('FREE', 'PRO', 'AGENCY');
create type public.alert_rule as enum ('ANY', 'PRICE_DROP', 'STOCK');
create type public.monitor_status as enum ('ACTIVE', 'PAUSED', 'ERROR');

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email varchar not null unique,
  plan_tier public.plan_tier not null default 'FREE',
  telegram_chat_id varchar null,
  language char(2) not null default 'es' check (language in ('es', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.monitors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  url text not null,
  title varchar not null,
  is_shopify boolean not null default false,
  css_selector text null,
  alert_rule public.alert_rule not null,
  last_value varchar not null,
  last_checked_at timestamptz null,
  interval_hours int not null check (interval_hours in (1, 6, 24)),
  status public.monitor_status not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.history (
  id uuid primary key default gen_random_uuid(),
  monitor_id uuid not null references public.monitors (id) on delete cascade,
  value varchar not null,
  recorded_at timestamptz not null default now()
);

create table public.webhook_events (
  event_id text primary key,
  provider text not null,
  event_type text null,
  received_at timestamptz not null default now(),
  processed_at timestamptz null
);

create index monitors_user_id_status_idx
  on public.monitors (user_id, status);

create index monitors_due_idx
  on public.monitors (status, last_checked_at);

create index history_monitor_recorded_idx
  on public.history (monitor_id, recorded_at desc);

create index history_recorded_at_idx
  on public.history (recorded_at);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger users_set_updated_at
  before update on public.users
  for each row
  execute function public.set_updated_at();

create trigger monitors_set_updated_at
  before update on public.monitors
  for each row
  execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, language)
  values (
    new.id,
    new.email,
    case when new.raw_user_meta_data ->> 'language' = 'en' then 'en' else 'es' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

create or replace function public.plan_max_monitors(p public.plan_tier)
returns int
language sql
immutable
as $$
  select case p
    when 'FREE' then 3
    when 'PRO' then 30
    when 'AGENCY' then 150
    else 3
  end;
$$;

create or replace function public.plan_min_interval_hours(p public.plan_tier)
returns int
language sql
immutable
as $$
  select case p
    when 'FREE' then 24
    when 'PRO' then 6
    when 'AGENCY' then 1
    else 24
  end;
$$;

create or replace function public.enforce_monitor_plan_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan public.plan_tier;
  v_max int;
  v_min int;
  v_active_count int;
begin
  select u.plan_tier
    into v_plan
    from public.users u
    where u.id = new.user_id;

  v_plan := coalesce(v_plan, 'FREE'::public.plan_tier);
  v_min := public.plan_min_interval_hours(v_plan);

  if new.interval_hours < v_min then
    raise exception using
      errcode = 'P0001',
      message = 'PLAN_INTERVAL_NOT_ALLOWED';
  end if;

  if new.status = 'ACTIVE' then
    v_max := public.plan_max_monitors(v_plan);
    select count(*)
      into v_active_count
      from public.monitors m
      where m.user_id = new.user_id
        and m.status = 'ACTIVE'
        and m.id is distinct from new.id;

    if v_active_count >= v_max then
      raise exception using
        errcode = 'P0001',
        message = 'PLAN_LIMIT_REACHED';
    end if;
  end if;

  return new;
end;
$$;

create trigger monitors_enforce_plan_limits
  before insert or update on public.monitors
  for each row
  execute function public.enforce_monitor_plan_limits();

create or replace function public.claim_webhook_event(
  p_event_id text,
  p_provider text,
  p_event_type text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inserted int;
begin
  insert into public.webhook_events (event_id, provider, event_type)
  values (p_event_id, p_provider, p_event_type)
  on conflict (event_id) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted = 1;
end;
$$;

alter table public.users enable row level security;
alter table public.monitors enable row level security;
alter table public.history enable row level security;
alter table public.webhook_events enable row level security;

create policy users_select_own
  on public.users
  for select
  to authenticated
  using (id = auth.uid());

create policy users_update_own
  on public.users
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy monitors_select_own
  on public.monitors
  for select
  to authenticated
  using (user_id = auth.uid());

create policy monitors_insert_own
  on public.monitors
  for insert
  to authenticated
  with check (user_id = auth.uid());

create policy monitors_update_own
  on public.monitors
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy monitors_delete_own
  on public.monitors
  for delete
  to authenticated
  using (user_id = auth.uid());

create policy history_select_own
  on public.history
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.monitors m
      where m.id = history.monitor_id
        and m.user_id = auth.uid()
    )
  );

revoke all on public.users from anon, authenticated;
grant select on public.users to authenticated;
grant update (email, telegram_chat_id, language) on public.users to authenticated;

revoke all on public.monitors from anon, authenticated;
grant select, insert, update, delete on public.monitors to authenticated;

revoke all on public.history from anon, authenticated;
grant select on public.history to authenticated;

revoke all on public.webhook_events from anon, authenticated;

grant all on public.users to service_role;
grant all on public.monitors to service_role;
grant all on public.history to service_role;
grant all on public.webhook_events to service_role;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.enforce_monitor_plan_limits() from public, anon, authenticated;
revoke all on function public.claim_webhook_event(text, text, text) from public, anon, authenticated;
grant execute on function public.claim_webhook_event(text, text, text) to service_role;
