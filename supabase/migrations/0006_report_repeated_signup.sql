-- Un correo que ya está en la lista se avisa (DEC-035). Devuelve false en vez
-- de fallar para que el intento siga contando en el límite por red; repetir el
-- mismo envío (mismo token) sigue siendo correcto.
drop function public.join_waitlist(text, text, uuid);

create function public.join_waitlist(p_email text, p_language text, p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- La escribe Cloudflare, por delante de Supabase; x-forwarded-for la puede
  -- falsificar quien llama. Sin cabecera (en local) no se limita.
  v_ip inet := nullif(current_setting('request.headers', true), '')::jsonb ->> 'cf-connecting-ip';
  v_network cidr;
  v_email text := lower(btrim(p_email));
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
  values (v_email, p_language, p_token)
  on conflict (email) do nothing;

  return exists (
    select 1 from public.waitlist w where w.email = v_email and w.signup_token = p_token
  );
end;
$$;

revoke execute on function public.join_waitlist(text, text, uuid) from public;
grant execute on function public.join_waitlist(text, text, uuid) to anon, authenticated, service_role;
