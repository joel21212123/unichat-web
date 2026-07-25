create table if not exists chat.subsala_miembro (
  subsala_id uuid not null references chat.subsala(id) on delete cascade,
  curso_id uuid not null references academic.curso(id) on delete cascade,
  usuario_id uuid not null references identity.usuario_base(id) on delete cascade,
  assigned_by uuid references identity.usuario_base(id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (subsala_id, usuario_id),
  constraint subsala_miembro_un_alumno_por_curso unique (curso_id, usuario_id)
);

create index if not exists idx_subsala_miembro_usuario
  on chat.subsala_miembro (usuario_id);
create index if not exists idx_subsala_miembro_curso_subsala
  on chat.subsala_miembro (curso_id, subsala_id);

alter table chat.subsala_miembro enable row level security;

revoke all on table chat.subsala_miembro from anon;
revoke insert, update, delete on table chat.subsala_miembro from authenticated;
grant select on table chat.subsala_miembro to authenticated;

drop policy if exists "subsala_miembro_select_self" on chat.subsala_miembro;
create policy "subsala_miembro_select_self"
on chat.subsala_miembro
for select
to authenticated
using (usuario_id = (select auth.uid()));

-- Sustituye el catálogo global por acceso según curso/asignación.
drop policy if exists "subsala_select" on chat.subsala;
drop policy if exists "subsala_select_auth" on chat.subsala;
drop policy if exists "subsala_select_scoped" on chat.subsala;
create policy "subsala_select_scoped"
on chat.subsala
for select
to authenticated
using (
  exists (
    select 1
    from identity.perfil_usuario pu
    where pu.user_id = (select auth.uid())
      and pu.nivel_admin is not null
  )
  or exists (
    select 1
    from academic.curso c
    where c.id = subsala.curso_id
      and c.activo = true
      and c.docente_id = (select auth.uid())
  )
  or exists (
    select 1
    from chat.subsala_miembro sm
    join academic.curso c on c.id = sm.curso_id and c.activo = true
    where sm.subsala_id = subsala.id
      and sm.usuario_id = (select auth.uid())
  )
);

create or replace function chat.listar_alumnos_subsalas_curso(p_curso_id uuid)
returns table (
  usuario_id uuid,
  nombre text,
  subsala_id uuid,
  subsala_nombre text
)
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_usuario uuid := auth.uid();
begin
  if v_usuario is null then
    raise exception 'Debes iniciar sesión.' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from academic.curso c
    where c.id = p_curso_id
      and c.activo = true
      and (
        c.docente_id = v_usuario
        or exists (
          select 1
          from identity.perfil_usuario pu
          where pu.user_id = v_usuario
            and pu.nivel_admin is not null
        )
      )
  ) then
    raise exception 'No tienes permiso para gestionar las subsalas de este curso.' using errcode = '42501';
  end if;

  return query
  select distinct
    ub.id,
    ub.nombre,
    sm.subsala_id,
    s.nombre
  from academic.grupo_academico ga
  join academic.grupo_miembro gm on gm.grupo_id = ga.id
  join identity.usuario_base ub on ub.id = gm.usuario_id and ub.rol = 'Alumno'
  left join chat.subsala_miembro sm
    on sm.curso_id = ga.curso_id and sm.usuario_id = gm.usuario_id
  left join chat.subsala s on s.id = sm.subsala_id
  where ga.curso_id = p_curso_id
  order by ub.nombre;
end;
$$;

create or replace function chat.asignar_alumnos_subsala(
  p_subsala_id uuid,
  p_usuario_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_usuario uuid := auth.uid();
  v_subsala chat.subsala%rowtype;
  v_ids uuid[];
  v_requested integer;
  v_valid integer;
begin
  if v_usuario is null then
    raise exception 'Debes iniciar sesión.' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_subsala_id::text, 0));

  select * into v_subsala
  from chat.subsala s
  where s.id = p_subsala_id
  for update;

  if not found or v_subsala.curso_id is null then
    raise exception 'La subsala no existe o no está vinculada a un curso.' using errcode = 'P0002';
  end if;

  if not exists (
    select 1
    from academic.curso c
    where c.id = v_subsala.curso_id
      and c.activo = true
      and (
        c.docente_id = v_usuario
        or exists (
          select 1
          from identity.perfil_usuario pu
          where pu.user_id = v_usuario
            and pu.nivel_admin is not null
        )
      )
  ) then
    raise exception 'No tienes permiso para asignar alumnos a esta subsala.' using errcode = '42501';
  end if;

  select coalesce(array_agg(distinct requested_id), array[]::uuid[])
  into v_ids
  from unnest(coalesce(p_usuario_ids, array[]::uuid[])) as requested(requested_id)
  where requested_id is not null;

  v_requested := cardinality(v_ids);
  if v_requested > v_subsala.capacity then
    raise exception 'La subsala admite un máximo de % alumnos.', v_subsala.capacity using errcode = '23514';
  end if;

  select count(distinct gm.usuario_id)::integer
  into v_valid
  from academic.grupo_miembro gm
  join academic.grupo_academico ga on ga.id = gm.grupo_id
  join identity.usuario_base ub on ub.id = gm.usuario_id and ub.rol = 'Alumno'
  where ga.curso_id = v_subsala.curso_id
    and gm.usuario_id = any(v_ids);

  if v_valid <> v_requested then
    raise exception 'Solo puedes asignar alumnos registrados en este curso.' using errcode = '23503';
  end if;

  delete from chat.subsala_miembro sm
  where sm.subsala_id = p_subsala_id
    and not (sm.usuario_id = any(v_ids));

  insert into chat.subsala_miembro (
    subsala_id, curso_id, usuario_id, assigned_by, assigned_at
  )
  select p_subsala_id, v_subsala.curso_id, requested_id, v_usuario, now()
  from unnest(v_ids) as requested(requested_id)
  on conflict (curso_id, usuario_id)
  do update set
    subsala_id = excluded.subsala_id,
    assigned_by = excluded.assigned_by,
    assigned_at = excluded.assigned_at;
end;
$$;

revoke execute on function chat.listar_alumnos_subsalas_curso(uuid) from public, anon;
revoke execute on function chat.asignar_alumnos_subsala(uuid, uuid[]) from public, anon;
grant execute on function chat.listar_alumnos_subsalas_curso(uuid) to authenticated;
grant execute on function chat.asignar_alumnos_subsala(uuid, uuid[]) to authenticated;
