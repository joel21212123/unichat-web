-- Cascade-safe archive for academic catalog entities.
-- Non-destructive: records are marked inactive/archived instead of being hard-deleted.

CREATE OR REPLACE FUNCTION public.rpc_admin_archivar_academico(p_entidad text, p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_admin boolean;
  v_rows integer := 0;
  v_ciclos integer := 0;
  v_cursos integer := 0;
  v_grupos integer := 0;
  v_espacios integer := 0;
  v_canales integer := 0;
  v_conversaciones integer := 0;
  v_course_ids uuid[] := ARRAY[]::uuid[];
  v_group_ids uuid[] := ARRAY[]::uuid[];
  v_space_ids uuid[] := ARRAY[]::uuid[];
  v_channel_ids uuid[] := ARRAY[]::uuid[];
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM identity.perfil_usuario p
    JOIN identity.usuario_base u ON u.id = p.user_id
    WHERE p.user_id = auth.uid()
      AND u.estado = 'Activo'
      AND (
        p.nivel_admin IS NOT NULL
        OR u.rol = 'Administrador'
      )
  ) INTO v_is_admin;

  IF NOT v_is_admin THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No autorizado');
  END IF;

  CASE p_entidad
    WHEN 'carrera' THEN
      SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
        INTO v_course_ids
        FROM academic.curso
       WHERE carrera_id = p_id;

      SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
        INTO v_group_ids
        FROM academic.grupo_academico
       WHERE curso_id = ANY(v_course_ids);

      SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
        INTO v_space_ids
        FROM chat.espacio
       WHERE curso_id = ANY(v_course_ids);

      SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
        INTO v_channel_ids
        FROM chat.canal
       WHERE espacio_id = ANY(v_space_ids);

      UPDATE academic.carrera
         SET activa = false,
             updated_at = now()
       WHERE id = p_id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;

      UPDATE academic.ciclo
         SET activo = false
       WHERE carrera_id = p_id
         AND activo = true;
      GET DIAGNOSTICS v_ciclos = ROW_COUNT;

      UPDATE academic.curso
         SET activo = false
       WHERE id = ANY(v_course_ids)
         AND activo = true;
      GET DIAGNOSTICS v_cursos = ROW_COUNT;

    WHEN 'ciclo' THEN
      SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
        INTO v_course_ids
        FROM academic.curso
       WHERE ciclo_id = p_id;

      SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
        INTO v_group_ids
        FROM academic.grupo_academico
       WHERE curso_id = ANY(v_course_ids);

      SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
        INTO v_space_ids
        FROM chat.espacio
       WHERE curso_id = ANY(v_course_ids);

      SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
        INTO v_channel_ids
        FROM chat.canal
       WHERE espacio_id = ANY(v_space_ids);

      UPDATE academic.ciclo
         SET activo = false
       WHERE id = p_id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;

      UPDATE academic.curso
         SET activo = false
       WHERE id = ANY(v_course_ids)
         AND activo = true;
      GET DIAGNOSTICS v_cursos = ROW_COUNT;

    WHEN 'curso' THEN
      v_course_ids := ARRAY[p_id]::uuid[];

      SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
        INTO v_group_ids
        FROM academic.grupo_academico
       WHERE curso_id = p_id;

      SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
        INTO v_space_ids
        FROM chat.espacio
       WHERE curso_id = p_id;

      SELECT COALESCE(array_agg(id), ARRAY[]::uuid[])
        INTO v_channel_ids
        FROM chat.canal
       WHERE espacio_id = ANY(v_space_ids);

      UPDATE academic.curso
         SET activo = false
       WHERE id = p_id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;

    WHEN 'grupo' THEN
      v_group_ids := ARRAY[p_id]::uuid[];

      UPDATE academic.grupo_academico
         SET activo = false
       WHERE id = p_id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;

    ELSE
      RETURN jsonb_build_object('ok', false, 'error', 'Entidad no soportada');
  END CASE;

  IF v_rows = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No se encontro el registro o ya no tienes acceso');
  END IF;

  IF array_length(v_group_ids, 1) IS NOT NULL THEN
    UPDATE academic.grupo_academico
       SET activo = false
     WHERE id = ANY(v_group_ids)
       AND activo = true;
    GET DIAGNOSTICS v_grupos = ROW_COUNT;
  END IF;

  IF array_length(v_space_ids, 1) IS NOT NULL THEN
    UPDATE chat.espacio
       SET activo = false,
           updated_at = now()
     WHERE id = ANY(v_space_ids)
       AND activo = true;
    GET DIAGNOSTICS v_espacios = ROW_COUNT;
  END IF;

  IF array_length(v_channel_ids, 1) IS NOT NULL THEN
    UPDATE chat.canal
       SET activo = false
     WHERE id = ANY(v_channel_ids)
       AND activo = true;
    GET DIAGNOSTICS v_canales = ROW_COUNT;
  END IF;

  UPDATE chat.conversacion
     SET archived_at = COALESCE(archived_at, now())
   WHERE archived_at IS NULL
     AND (
       curso_id = ANY(v_course_ids)
       OR grupo_id = ANY(v_group_ids)
       OR canal_id = ANY(v_channel_ids)
     );
  GET DIAGNOSTICS v_conversaciones = ROW_COUNT;

  RETURN jsonb_build_object(
    'ok', true,
    'archived_id', p_id,
    'entidad', p_entidad,
    'counts', jsonb_build_object(
      'ciclos', v_ciclos,
      'cursos', v_cursos,
      'grupos', v_grupos,
      'espacios', v_espacios,
      'canales', v_canales,
      'conversaciones', v_conversaciones
    )
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rpc_admin_archivar_academico(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_admin_archivar_academico(text, uuid) TO authenticated;
