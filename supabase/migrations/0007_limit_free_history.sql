-- El plan FREE ve 30 días de historial (DEC-042). No se borra nada: lo anterior
-- queda oculto y vuelve a verse al subir de plan.

-- NULL: sin límite. Un plan desconocido se trata como FREE.
create function public.plan_history_days(p public.plan_tier)
returns int
language sql
immutable
set search_path = ''
as $$
  select case when p in ('PRO', 'AGENCY') then null else 30 end;
$$;

-- Desde cuándo puede ver historial quien consulta. Sin sesión da NULL, y nada
-- es posterior a NULL.
create function public.history_cutoff()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select coalesce(now() - make_interval(days => public.plan_history_days(u.plan_tier)), '-infinity')
    from public.users u
    where u.id = (select auth.uid());
$$;

alter policy history_select_own on public.history
  using (
    recorded_at >= (select public.history_cutoff())
    and exists (
      select 1
      from public.monitors m
      where m.id = history.monitor_id
        and m.user_id = (select auth.uid())
    )
  );

-- Historial visible de un monitor propio, o de todos, en los últimos p_days.
-- El historial solo guarda cambios: si el primero cae dentro del plazo, falta el
-- valor que ya regía al empezar. Se añade con carried = true y la fecha del
-- comienzo del plazo; la fecha real, anterior, no sale de la base.
create function public.monitor_history(p_monitor_id uuid default null, p_days int default null)
returns table (id uuid, monitor_id uuid, value varchar, recorded_at timestamptz, carried boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with span as (
    select greatest(public.history_cutoff(), now() - make_interval(days => p_days)) as since
  ),
  own as (
    select m.id
      from public.monitors m
      where m.user_id = (select auth.uid())
        and (p_monitor_id is null or m.id = p_monitor_id)
  )
  select h.id, h.monitor_id, h.value, h.recorded_at, false
    from span
    cross join own
    join public.history h on h.monitor_id = own.id and h.recorded_at >= span.since
  union all
  select before.id, own.id, before.value, span.since, true
    from span
    cross join own
    cross join lateral (
      select h.id, h.value
        from public.history h
        where h.monitor_id = own.id
          and h.recorded_at < span.since
        order by h.recorded_at desc, h.id
        limit 1
    ) before;
$$;

revoke all on function public.plan_history_days(public.plan_tier) from public, anon, authenticated;
revoke all on function public.history_cutoff() from public, anon, authenticated;
revoke all on function public.monitor_history(uuid, int) from public, anon, authenticated;
grant execute on function public.plan_history_days(public.plan_tier) to authenticated;
grant execute on function public.history_cutoff() to authenticated;
grant execute on function public.monitor_history(uuid, int) to authenticated;
