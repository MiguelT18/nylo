-- Lista de espera de la landing (DEC-023, T-011). Nadie puede leerla ni
-- escribirla directamente: el visitante anónimo solo ejecuta las dos funciones.
create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  email varchar(254) not null unique
    check (email = lower(email) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  language char(2) not null check (language in ('es', 'en')),
  -- Lo genera el navegador y permite añadir el teléfono justo después.
  signup_token uuid not null,
  phone varchar(16) null check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  whatsapp_consent_at timestamptz null,
  created_at timestamptz not null default now(),
  check ((phone is null) = (whatsapp_consent_at is null))
);

create index waitlist_signup_token_idx on public.waitlist (signup_token);

alter table public.waitlist enable row level security;
revoke all on public.waitlist from anon, authenticated;

-- Un correo repetido responde igual que uno nuevo, para no revelar que ya
-- estaba. Mientras no tenga teléfono, vale el token del último intento.
create function public.join_waitlist(p_email text, p_language text, p_token uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.waitlist (email, language, signup_token)
  values (lower(btrim(p_email)), p_language, p_token)
  on conflict (email) do update set signup_token = excluded.signup_token
    where public.waitlist.phone is null;
$$;

-- Sin casilla marcada no se guarda el teléfono. Un token desconocido no falla,
-- y el primer teléfono no se sobrescribe.
create function public.add_waitlist_phone(p_token uuid, p_phone text, p_consent boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_consent is not true then
    raise exception 'CONSENT_REQUIRED' using errcode = '22023';
  end if;

  update public.waitlist
  set phone = p_phone, whatsapp_consent_at = now()
  where signup_token = p_token and phone is null;
end;
$$;

revoke execute on function public.join_waitlist(text, text, uuid) from public;
revoke execute on function public.add_waitlist_phone(uuid, text, boolean) from public;
grant execute on function public.join_waitlist(text, text, uuid) to anon, authenticated, service_role;
grant execute on function public.add_waitlist_phone(uuid, text, boolean) to anon, authenticated, service_role;
