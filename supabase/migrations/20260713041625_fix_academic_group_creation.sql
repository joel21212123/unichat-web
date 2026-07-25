-- This trigger maintains derived chat records for an academic group. The
-- originating grupo_academico INSERT is already restricted to administrators
-- by RLS. SECURITY DEFINER is required so the trigger can atomically create
-- system-owned chat rows and memberships without widening client RLS policies.
CREATE OR REPLACE FUNCTION chat.fn_crear_conversacion_grupo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_conv_id   uuid;
  v_remitente uuid;
  v_titulo    text;
BEGIN
  SELECT c.nombre || ' — ' || NEW.nombre
  INTO v_titulo
  FROM academic.curso AS c
  WHERE c.id = NEW.curso_id;

  v_remitente := NEW.docente_id;

  INSERT INTO chat.conversacion (titulo, tipo, curso_id, grupo_id, creado_por)
  VALUES (
    COALESCE(v_titulo, NEW.nombre),
    'grupal',
    NEW.curso_id,
    NEW.id,
    NEW.docente_id
  )
  RETURNING id INTO v_conv_id;

  IF NEW.docente_id IS NOT NULL THEN
    INSERT INTO chat.conversacion_miembro (conversacion_id, usuario_id)
    VALUES (v_conv_id, NEW.docente_id)
    ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO chat.conversacion_miembro (conversacion_id, usuario_id)
  SELECT v_conv_id, gm.usuario_id
  FROM academic.grupo_miembro AS gm
  WHERE gm.grupo_id = NEW.id
  ON CONFLICT DO NOTHING;

  INSERT INTO chat.mensaje (conversacion_id, remitente_id, tipo, metadata_json)
  VALUES (
    v_conv_id,
    v_remitente,
    'sistema',
    jsonb_build_object('text', 'Grupo creado por administración')
  );

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION chat.fn_crear_conversacion_grupo() FROM PUBLIC, anon, authenticated;
