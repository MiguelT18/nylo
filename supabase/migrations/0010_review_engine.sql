-- Motor de revisión (P2, RF-04 y RF-05). Las lecturas las hace la Edge Function
-- `check-monitors`; aquí se reparten los monitores y se guarda cada resultado
-- entero o nada.

-- Cuándo empezó el último intento. Reserva el monitor mientras se lee, limita
-- «Revisar ahora» y sirve de contraseña para guardar el resultado.
alter table public.monitors add column attempted_at timestamptz null;

-- Reserva los monitores que toca revisar. Diez minutos de margen: el cron sale
-- cada hora y, sin él, uno de cada hora revisado a las 12:00:07 no tocaría a las
-- 13:00:00 y esperaría dos. Primero los que llevan más sin intentarse, para que
-- uno que tumbe la función no deje sin turno a los demás.
create function public.claim_due_monitors(p_limit int)
returns table (
  id uuid, user_id uuid, url text, title varchar, is_shopify boolean, css_selector text,
  alert_rule public.alert_rule, last_value varchar, attempted_at timestamptz
)
language sql
set search_path = ''
as $$
  with due as (
    select m.id
      from public.monitors m
      where (
          (m.status = 'ACTIVE'
            and (m.last_checked_at is null
              or m.last_checked_at <= now() - make_interval(hours => m.interval_hours) + interval '10 minutes'))
          or (m.status = 'ERROR' and m.retry_at <= now() + interval '10 minutes')
        )
        and (m.attempted_at is null or m.attempted_at < now() - interval '10 minutes')
      order by m.attempted_at nulls first, m.id
      limit greatest(p_limit, 0)
      for update skip locked
  )
  update public.monitors m
    set attempted_at = now()
    from due
    where m.id = due.id
    returning m.id, m.user_id, m.url, m.title, m.is_shopify, m.css_selector, m.alert_rule, m.last_value, m.attempted_at;
$$;

-- «Revisar ahora»: como mucho una vez por minuto. Sin filas, toca esperar.
create function public.claim_monitor(p_monitor_id uuid, p_user_id uuid)
returns table (
  id uuid, user_id uuid, url text, title varchar, is_shopify boolean, css_selector text,
  alert_rule public.alert_rule, last_value varchar, attempted_at timestamptz
)
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.monitors m
      where m.id = p_monitor_id and m.user_id = p_user_id and m.status <> 'PAUSED'
  ) then
    raise exception using errcode = 'P0001', message = 'MONITOR_NOT_FOUND';
  end if;

  return query
    update public.monitors m
      set attempted_at = now()
      where m.id = p_monitor_id
        and m.user_id = p_user_id
        and m.status <> 'PAUSED'
        and (m.attempted_at is null or m.attempted_at < now() - interval '60 seconds')
      returning m.id, m.user_id, m.url, m.title, m.is_shopify, m.css_selector, m.alert_rule, m.last_value, m.attempted_at;
end;
$$;

-- Guarda una lectura buena. `p_value` es NULL si no cambió nada. Devuelve el
-- estado en que queda, o NULL si la lectura ya no vale: mientras se leía, el
-- monitor se borró, se pausó, se volvió a elegir o lo tomó otro intento.
create function public.save_reading(
  p_monitor_id uuid,
  p_attempted_at timestamptz,
  p_css_selector text,
  p_previous text,
  p_value text default null
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_status public.monitor_status := 'ACTIVE';
begin
  perform 1
    from public.monitors m
    where m.id = p_monitor_id
      and m.attempted_at = p_attempted_at
      and m.css_selector is not distinct from p_css_selector
      and m.last_value = p_previous
      and m.status <> 'PAUSED'
    for update;
  if not found then
    return null;
  end if;

  begin
    update public.monitors
      set status = v_status, last_checked_at = now(), last_value = coalesce(p_value, last_value)
      where id = p_monitor_id;
  exception when raise_exception then
    -- Se recupera de un error, pero otro ocupó su hueco en el plan.
    if sqlerrm <> 'PLAN_LIMIT_REACHED' then
      raise;
    end if;
    v_status := 'PAUSED';
    update public.monitors
      set status = v_status, last_checked_at = now(), last_value = coalesce(p_value, last_value)
      where id = p_monitor_id;
  end;

  if p_value is not null then
    insert into public.history (monitor_id, value) values (p_monitor_id, p_value);
  end if;

  return v_status;
end;
$$;

-- Anota un fallo (DEC-017): tres reintentos, uno por hora. `p_final` no reintenta.
-- Insistir a mano no gasta reintentos. Devuelve si hay que avisar, que es una sola
-- vez, o NULL si el intento ya no vale.
create function public.save_failure(
  p_monitor_id uuid,
  p_attempted_at timestamptz,
  p_final boolean,
  p_manual boolean
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_monitor public.monitors;
  v_was_error boolean;
  v_attempts int;
  v_gives_up boolean;
begin
  select m.* into v_monitor
    from public.monitors m
    where m.id = p_monitor_id and m.attempted_at = p_attempted_at and m.status <> 'PAUSED'
    for update;
  if not found then
    return null;
  end if;

  v_was_error := v_monitor.status = 'ERROR';
  if v_was_error and v_monitor.retry_at is null then
    return false;
  end if;

  v_attempts := v_monitor.failed_attempts + case when p_manual and v_was_error then 0 else 1 end;
  v_gives_up := p_final or v_attempts > 3;

  update public.monitors
    set status = 'ERROR',
        failed_attempts = v_attempts,
        retry_at = case
          when v_gives_up then null
          when p_manual and v_was_error then v_monitor.retry_at
          else now() + interval '1 hour'
        end
    where id = p_monitor_id;

  return v_gives_up;
end;
$$;

-- Solo el motor. Sin `security definer`: si a alguien se le escapara un permiso,
-- seguiría mandando RLS.
revoke all on function public.claim_due_monitors(int) from public, anon, authenticated;
revoke all on function public.claim_monitor(uuid, uuid) from public, anon, authenticated;
revoke all on function public.save_reading(uuid, timestamptz, text, text, text) from public, anon, authenticated;
revoke all on function public.save_failure(uuid, timestamptz, boolean, boolean) from public, anon, authenticated;
grant execute on function public.claim_due_monitors(int) to service_role;
grant execute on function public.claim_monitor(uuid, uuid) to service_role;
grant execute on function public.save_reading(uuid, timestamptz, text, text, text) to service_role;
grant execute on function public.save_failure(uuid, timestamptz, boolean, boolean) to service_role;
