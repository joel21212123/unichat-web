-- Corrige el canal universitario "ing web" creado accidentalmente dentro del
-- espacio personal homónimo. Se usan claves funcionales, no UUID generados,
-- para que la migración sea portable e idempotente.
with target_space as (
  select e.id
  from chat.espacio e
  join academic.curso c on c.id = e.curso_id
  where e.tipo = 'academico'
    and e.activo = true
    and c.codigo = '544d44'
    and c.activo = true
  order by e.created_at desc
  limit 1
), source_space as (
  select e.id
  from chat.espacio e
  where e.tipo = 'libre'
    and e.nombre = 'ing web'
    and e.activo = true
  order by e.created_at desc
  limit 1
)
update chat.canal c
set espacio_id = target_space.id
from target_space, source_space
where c.espacio_id = source_space.id
  and c.nombre = 'ing web'
  and c.descripcion = 'web'
  and c.tipo = 'voz'
  and c.activo = true;
