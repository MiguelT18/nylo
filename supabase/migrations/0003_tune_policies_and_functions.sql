-- Con (select auth.uid()) Postgres resuelve el usuario una vez por consulta y no
-- una vez por fila. El acceso permitido no cambia.
alter policy users_select_own on public.users
  using (id = (select auth.uid()));

alter policy users_update_own on public.users
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

alter policy monitors_select_own on public.monitors
  using (user_id = (select auth.uid()));

alter policy monitors_update_own on public.monitors
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

alter policy monitors_delete_own on public.monitors
  using (user_id = (select auth.uid()));

alter policy history_select_own on public.history
  using (
    exists (
      select 1
      from public.monitors m
      where m.id = history.monitor_id
        and m.user_id = (select auth.uid())
    )
  );

-- Sin ruta de búsqueda fija, quien llama podría colar objetos con el mismo nombre.
alter function public.set_updated_at() set search_path = '';
alter function public.plan_max_monitors(public.plan_tier) set search_path = '';
alter function public.plan_min_interval_hours(public.plan_tier) set search_path = '';
