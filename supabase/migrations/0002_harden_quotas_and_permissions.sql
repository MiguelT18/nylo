-- Reintentos de monitores en ERROR (DEC-017).
alter table public.monitors
  add column failed_attempts int not null default 0 check (failed_attempts >= 0),
  add column retry_at timestamptz null;

create index monitors_retry_idx
  on public.monitors (retry_at)
  where status = 'ERROR' and retry_at is not null;

-- Las cuotas se validan solo al crear, activar o cambiar la frecuencia: guardar
-- una lectura, marcar ERROR o pausar nunca puede fallar por el plan.
create or replace function public.enforce_monitor_plan_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_activating boolean := new.status = 'ACTIVE';
  v_interval_changed boolean := true;
  v_plan public.plan_tier;
  v_active_count int;
begin
  if tg_op = 'UPDATE' then
    v_activating := v_activating and old.status <> 'ACTIVE';
    v_interval_changed := new.interval_hours <> old.interval_hours;
  end if;

  if new.status <> 'ERROR' then
    new.failed_attempts := 0;
    new.retry_at := null;
  end if;

  if not v_activating and not v_interval_changed then
    return new;
  end if;

  -- El bloqueo pone en fila las altas simultáneas del mismo usuario.
  select u.plan_tier
    into v_plan
    from public.users u
    where u.id = new.user_id
    for no key update;

  v_plan := coalesce(v_plan, 'FREE'::public.plan_tier);

  if new.interval_hours < public.plan_min_interval_hours(v_plan) then
    raise exception using errcode = 'P0001', message = 'PLAN_INTERVAL_NOT_ALLOWED';
  end if;

  if v_activating then
    select count(*)
      into v_active_count
      from public.monitors m
      where m.user_id = new.user_id
        and m.status = 'ACTIVE'
        and m.id <> new.id;

    if v_active_count >= public.plan_max_monitors(v_plan) then
      raise exception using errcode = 'P0001', message = 'PLAN_LIMIT_REACHED';
    end if;
  end if;

  return new;
end;
$$;

-- Al cambiar de plan se ajusta la frecuencia y se pausan los sobrantes, los más
-- antiguos primero (docs/08). No se borra nada.
create function public.apply_plan_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.monitors
    set interval_hours = public.plan_min_interval_hours(new.plan_tier)
    where user_id = new.id
      and interval_hours < public.plan_min_interval_hours(new.plan_tier);

  update public.monitors
    set status = 'PAUSED'
    where id in (
      select m.id
        from public.monitors m
        where m.user_id = new.id
          and m.status = 'ACTIVE'
        order by m.created_at desc, m.id
        offset public.plan_max_monitors(new.plan_tier)
    );

  return null;
end;
$$;

create trigger users_apply_plan_limits
  after update of plan_tier on public.users
  for each row
  when (old.plan_tier is distinct from new.plan_tier)
  execute function public.apply_plan_limits();

-- El correo solo cambia cuando Auth lo ha verificado.
create function public.sync_user_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.users set email = new.email where id = new.id;
  return null;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.sync_user_email();

-- Alta de monitor e historial inicial en una sola transacción.
create function public.create_monitor(
  p_url text,
  p_title text,
  p_alert_rule public.alert_rule,
  p_initial_value text,
  p_is_shopify boolean default false,
  p_css_selector text default null,
  p_interval_hours int default null
)
returns public.monitors
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_plan public.plan_tier;
  v_monitor public.monitors;
begin
  select u.plan_tier into v_plan from public.users u where u.id = v_user_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'UNAUTHORIZED';
  end if;

  if p_url is null or p_url !~* '^https?://[^/[:space:]]+' then
    raise exception using errcode = 'P0001', message = 'INVALID_URL';
  end if;

  if coalesce(btrim(p_title), '') = ''
     or coalesce(btrim(p_initial_value), '') = ''
     or (p_is_shopify is not true and coalesce(btrim(p_css_selector), '') = '') then
    raise exception using errcode = 'P0001', message = 'EXTRACTION_FAILED';
  end if;

  insert into public.monitors (
    user_id, url, title, is_shopify, css_selector,
    alert_rule, last_value, last_checked_at, interval_hours
  )
  values (
    v_user_id, p_url, btrim(p_title), coalesce(p_is_shopify, false), p_css_selector,
    p_alert_rule, btrim(p_initial_value), now(),
    coalesce(p_interval_hours, public.plan_min_interval_hours(v_plan))
  )
  returning * into v_monitor;

  insert into public.history (monitor_id, value)
  values (v_monitor.id, v_monitor.last_value);

  return v_monitor;
end;
$$;

-- Registra el evento del MoR y cambia el plan en la misma transacción: si algo
-- falla, no queda registrado y el reintento del proveedor se procesa.
create function public.apply_subscription_event(
  p_event_id text,
  p_provider text,
  p_event_type text,
  p_plan public.plan_tier,
  p_user_id uuid default null,
  p_email text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.webhook_events (event_id, provider, event_type)
  values (p_event_id, p_provider, p_event_type)
  on conflict (event_id) do nothing;
  if not found then
    return 'DUPLICATE';
  end if;

  -- Producto desconocido: queda registrado sin procesar para conciliarlo.
  if p_plan is null then
    return 'UNKNOWN_PLAN';
  end if;

  update public.users
    set plan_tier = p_plan
    where case
      when p_user_id is not null then id = p_user_id
      else lower(email) = lower(p_email)
    end;
  if not found then
    return 'USER_NOT_FOUND';
  end if;

  update public.webhook_events set processed_at = now() where event_id = p_event_id;
  return 'APPLIED';
end;
$$;

-- Registraba el evento sin cambiar el plan; la sustituye apply_subscription_event.
drop function public.claim_webhook_event(text, text, text);

-- El cliente solo escribe lo que es suyo decidir. El resto lo escribe el servidor.
revoke update on public.users from authenticated;
revoke update (email, telegram_chat_id, language) on public.users from authenticated;
grant update (language) on public.users to authenticated;

drop policy monitors_insert_own on public.monitors;
revoke insert, update on public.monitors from authenticated;
grant update (title, alert_rule, interval_hours, status) on public.monitors to authenticated;

revoke all on function public.apply_plan_limits() from public, anon, authenticated;
revoke all on function public.sync_user_email() from public, anon, authenticated;
revoke all on function public.apply_subscription_event(text, text, text, public.plan_tier, uuid, text)
  from public, anon, authenticated;
grant execute on function public.apply_subscription_event(text, text, text, public.plan_tier, uuid, text)
  to service_role;
revoke all on function public.create_monitor(text, text, public.alert_rule, text, boolean, text, int)
  from public, anon, authenticated;
grant execute on function public.create_monitor(text, text, public.alert_rule, text, boolean, text, int)
  to authenticated;
