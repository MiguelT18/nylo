-- Selector visual (RF-03). Lo que se guarda viene ahora de páginas ajenas: se
-- limita su tamaño para que nadie llene la base desde su propia cuenta.
alter table public.monitors
  add constraint monitors_text_length_check check (
    length(url) <= 2048 and length(title) <= 200 and length(css_selector) <= 1000 and length(last_value) <= 200
  );

-- El mismo dato de la misma página, una sola vez (docs/07, D16). El precio y el
-- stock de un producto sí pueden vigilarse por separado. Con md5 porque una
-- dirección larga no cabe en un índice.
create unique index monitors_no_duplicates_idx
  on public.monitors (user_id, md5(url || ' ' || css_selector))
  where css_selector is not null;

-- Vuelve a elegir el dato de un monitor (docs/07, caso 2). Un monitor en ERROR
-- se reactiva y cuenta para la cuota; uno en pausa sigue en pausa.
create function public.reselect_monitor(
  p_monitor_id uuid,
  p_css_selector text,
  p_value text,
  p_alert_rule public.alert_rule
)
returns public.monitors
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_previous text;
  v_monitor public.monitors;
begin
  if coalesce(btrim(p_css_selector), '') = '' or coalesce(btrim(p_value), '') = '' or p_alert_rule is null then
    raise exception using errcode = 'P0001', message = 'EXTRACTION_FAILED';
  end if;

  select m.last_value into v_previous
    from public.monitors m
    where m.id = p_monitor_id and m.user_id = auth.uid() and not m.is_shopify
    for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'MONITOR_NOT_FOUND';
  end if;

  update public.monitors
    set css_selector = p_css_selector,
        alert_rule = p_alert_rule,
        last_value = btrim(p_value),
        last_checked_at = now(),
        status = case when status = 'ERROR' then 'ACTIVE'::public.monitor_status else status end
    where id = p_monitor_id
    returning * into v_monitor;

  if v_monitor.last_value <> v_previous then
    insert into public.history (monitor_id, value) values (v_monitor.id, v_monitor.last_value);
  end if;

  return v_monitor;
end;
$$;

revoke all on function public.reselect_monitor(uuid, text, text, public.alert_rule) from public, anon;
grant execute on function public.reselect_monitor(uuid, text, text, public.alert_rule) to authenticated;
