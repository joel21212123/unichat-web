-- Permite que cada usuario elimine exclusivamente sus propias historias.
-- Cambio aditivo: no elimina datos durante la migración.
create or replace function public.rpc_eliminar_historia(p_historia_id uuid)
returns table(imagen_url text)
language plpgsql
security definer
set search_path = pg_catalog, social
as $$
begin
  if auth.uid() is null then
    raise exception 'UNAUTHORIZED' using errcode = '42501';
  end if;

  return query
  delete from social.historia as h
  where h.id = p_historia_id
    and h.usuario_id = auth.uid()
  returning h.imagen_url;

  if not found then
    raise exception 'STORY_NOT_FOUND_OR_FORBIDDEN' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.rpc_eliminar_historia(uuid) from public;
revoke all on function public.rpc_eliminar_historia(uuid) from anon;
grant execute on function public.rpc_eliminar_historia(uuid) to authenticated;
