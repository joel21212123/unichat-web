-- Chat único por curso, inicialmente bloqueado y sincronizado con docentes/alumnos.
alter table chat.conversacion
  add column if not exists chat_habilitado boolean not null default true;

create unique index if not exists uq_conversacion_curso_principal
  on chat.conversacion (curso_id)
  where curso_id is not null and grupo_id is null and canal_id is null and tipo = 'grupal';

create or replace function chat.fn_sync_chat_curso()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_conversacion uuid;
begin
  if new.docente_id is null then
    update chat.conversacion
       set titulo = new.nombre,
           chat_habilitado = false,
           archived_at = case when new.activo then archived_at else coalesce(archived_at, now()) end
     where curso_id = new.id and grupo_id is null and canal_id is null and tipo = 'grupal';
    return new;
  end if;

  insert into chat.conversacion (titulo, tipo, curso_id, creado_por, chat_habilitado, archived_at)
  values (new.nombre, 'grupal', new.id, new.docente_id, new.activo,
          case when new.activo then null else now() end)
  on conflict (curso_id) where curso_id is not null and grupo_id is null and canal_id is null and tipo = 'grupal'
  do update set titulo = excluded.titulo,
                creado_por = excluded.creado_por,
                archived_at = excluded.archived_at,
                chat_habilitado = case
                  when not new.activo then false
                  when tg_op = 'UPDATE' and not old.activo and new.activo then true
                  else chat.conversacion.chat_habilitado
                end
  returning id into v_conversacion;

  if tg_op = 'UPDATE' and old.docente_id is distinct from new.docente_id and old.docente_id is not null then
    delete from chat.conversacion_miembro
     where conversacion_id = v_conversacion and usuario_id = old.docente_id;
  end if;

  insert into chat.conversacion_miembro (conversacion_id, usuario_id)
  values (v_conversacion, new.docente_id)
  on conflict (conversacion_id, usuario_id) do nothing;

  insert into chat.conversacion_miembro (conversacion_id, usuario_id)
  select v_conversacion, gm.usuario_id
    from academic.grupo_academico ga
    join academic.grupo_miembro gm on gm.grupo_id = ga.id
   where ga.curso_id = new.id
  on conflict (conversacion_id, usuario_id) do nothing;
  return new;
end;
$$;

revoke execute on function chat.fn_sync_chat_curso() from public, anon, authenticated;

drop trigger if exists trg_sync_chat_curso on academic.curso;
create trigger trg_sync_chat_curso
after insert or update of docente_id, nombre, activo on academic.curso
for each row execute function chat.fn_sync_chat_curso();

create or replace function chat.fn_sync_miembro_chat_curso()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_usuario uuid := coalesce(new.usuario_id, old.usuario_id);
  v_curso uuid;
  v_conversacion uuid;
begin
  select ga.curso_id into v_curso
    from academic.grupo_academico ga
   where ga.id = coalesce(new.grupo_id, old.grupo_id);
  select c.id into v_conversacion
    from chat.conversacion c
   where c.curso_id = v_curso and c.grupo_id is null and c.canal_id is null and c.tipo = 'grupal';

  if v_conversacion is null then return coalesce(new, old); end if;
  if tg_op = 'INSERT' then
    insert into chat.conversacion_miembro (conversacion_id, usuario_id)
    values (v_conversacion, v_usuario)
    on conflict (conversacion_id, usuario_id) do nothing;
  elsif not exists (
    select 1 from academic.grupo_miembro gm
    join academic.grupo_academico ga on ga.id = gm.grupo_id
    where ga.curso_id = v_curso and gm.usuario_id = v_usuario
  ) and not exists (
    select 1 from academic.curso cu where cu.id = v_curso and cu.docente_id = v_usuario
  ) then
    delete from chat.conversacion_miembro
     where conversacion_id = v_conversacion and usuario_id = v_usuario;
  end if;
  return coalesce(new, old);
end;
$$;

revoke execute on function chat.fn_sync_miembro_chat_curso() from public, anon, authenticated;
drop trigger if exists trg_sync_miembro_chat_curso on academic.grupo_miembro;
create trigger trg_sync_miembro_chat_curso
after insert or delete on academic.grupo_miembro
for each row execute function chat.fn_sync_miembro_chat_curso();

-- Backfill incremental: no elimina ni reemplaza conversaciones existentes.
insert into chat.conversacion (titulo, tipo, curso_id, creado_por, chat_habilitado, archived_at)
select cu.nombre, 'grupal', cu.id, cu.docente_id, cu.activo,
       case when cu.activo then null else now() end
from academic.curso cu
where cu.docente_id is not null
on conflict (curso_id) where curso_id is not null and grupo_id is null and canal_id is null and tipo = 'grupal'
do nothing;

insert into chat.conversacion_miembro (conversacion_id, usuario_id)
select c.id, x.usuario_id
from chat.conversacion c
join lateral (
  select cu.docente_id as usuario_id from academic.curso cu where cu.id = c.curso_id
  union
  select gm.usuario_id from academic.grupo_academico ga
  join academic.grupo_miembro gm on gm.grupo_id = ga.id
  where ga.curso_id = c.curso_id
) x on x.usuario_id is not null
where c.curso_id is not null and c.grupo_id is null and c.canal_id is null and c.tipo = 'grupal'
on conflict (conversacion_id, usuario_id) do nothing;

drop policy if exists msg_select_member on chat.mensaje;
create policy msg_select_member on chat.mensaje for select to authenticated
using (
  conversacion_id in (select conversacion_id from chat.conversacion_miembro where usuario_id = (select auth.uid()))
  and exists (select 1 from chat.conversacion c where c.id = conversacion_id and c.chat_habilitado)
);

drop policy if exists msg_insert_member on chat.mensaje;
create policy msg_insert_member on chat.mensaje for insert to authenticated
with check (
  remitente_id = (select auth.uid())
  and conversacion_id in (select conversacion_id from chat.conversacion_miembro where usuario_id = (select auth.uid()))
  and exists (select 1 from chat.conversacion c where c.id = conversacion_id and c.chat_habilitado)
);
