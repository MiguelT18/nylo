-- Foto que la persona le pone a un producto para reconocerlo (DEC-048). El panel
-- la reduce antes de enviarla, así que cabe en la propia fila: se borra con ella
-- y la protege la misma RLS, sin otro servicio. Solo se admite un JPEG incrustado,
-- nunca una dirección de fuera.
alter table public.monitors
  add column photo text null
  constraint monitors_photo_check check (
    length(photo) <= 40000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'
  );

grant update (photo) on public.monitors to authenticated;
