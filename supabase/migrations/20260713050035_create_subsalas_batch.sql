alter table chat.subsala
  add column if not exists curso_id uuid references academic.curso(id) on delete restrict;

create index if not exists idx_subsala_curso_id on chat.subsala (curso_id);

-- Vincula datos históricos solo cuando el nombre identifica un único curso.
update chat.subsala s
set curso_id = c.id
from academic.curso c
where s.curso_id is null
  and lower(s.course_name) = lower(c.nombre)
  and 1 = (select count(*) from academic.curso c2 where lower(c2.nombre) = lower(s.course_name));

create or replace function chat.crear_subsalas_curso(
  p_curso_id uuid,
  p_nombre_base text,
  p_cantidad integer
)
returns setof chat.subsala
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_course_name text;
  v_existing integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Debes iniciar sesión.' using errcode = '42501';
  end if;
  if p_cantidad not between 1 and 6 then
    raise exception 'La cantidad debe estar entre 1 y 6.' using errcode = '22023';
  end if;
  if nullif(btrim(p_nombre_base), '') is null then
    raise exception 'Ingresa un nombre base.' using errcode = '22023';
  end if;

  select c.nombre into v_course_name
  from academic.curso c
  where c.id = p_curso_id
    and c.activo
    and (
      c.docente_id = (select auth.uid())
      or exists (
        select 1 from identity.perfil_usuario p
        where p.user_id = (select auth.uid()) and p.nivel_admin is not null
      )
    );
  if v_course_name is null then
    raise exception 'No tienes permiso para crear subsalas en este curso.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_curso_id::text, 0));
  select count(*) into v_existing
  from chat.subsala s
  where s.curso_id = p_curso_id
     or (s.curso_id is null and lower(s.course_name) = lower(v_course_name));
  if v_existing + p_cantidad > 6 then
    raise exception 'Este curso solo puede tener un máximo de 6 subsalas.' using errcode = '23514';
  end if;

  return query
  insert into chat.subsala (nombre, course_name, curso_id, topic, capacity, active, created_by)
  select case when p_cantidad = 1 then btrim(p_nombre_base)
              else btrim(p_nombre_base) || ' ' || n::text end,
         v_course_name, p_curso_id, null, 6, true, (select auth.uid())
  from generate_series(1, p_cantidad) n
  returning *;
end;
$$;

revoke execute on function chat.crear_subsalas_curso(uuid, text, integer) from public, anon;
grant execute on function chat.crear_subsalas_curso(uuid, text, integer) to authenticated;
revoke insert on table chat.subsala from authenticated;
