-- Safe admin archive helpers for academic catalog and voice channels.
-- Non-destructive: records are marked inactive instead of hard-deleted.

ALTER TABLE academic.grupo_academico
  ADD COLUMN IF NOT EXISTS activo boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_grupo_academico_activo
  ON academic.grupo_academico (activo);

CREATE OR REPLACE FUNCTION public.rpc_admin_archivar_academico(p_entidad text, p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_admin boolean;
  v_rows integer := 0;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM identity.perfil_usuario p
    WHERE p.user_id = auth.uid()
      AND p.nivel_admin IS NOT NULL
  ) INTO v_is_admin;

  IF NOT v_is_admin THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No autorizado');
  END IF;

  CASE p_entidad
    WHEN 'carrera' THEN
      UPDATE academic.carrera
         SET activa = false,
             updated_at = now()
       WHERE id = p_id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;
    WHEN 'ciclo' THEN
      UPDATE academic.ciclo
         SET activo = false
       WHERE id = p_id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;
    WHEN 'curso' THEN
      UPDATE academic.curso
         SET activo = false
       WHERE id = p_id;
      GET DIAGNOSTICS v_rows = ROW_COUNT;
    WHEN 'grupo' THEN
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

  RETURN jsonb_build_object('ok', true, 'archived_id', p_id, 'entidad', p_entidad);
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_admin_archivar_canal_voz(p_canal_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_admin boolean;
  v_rows integer := 0;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM identity.perfil_usuario p
    WHERE p.user_id = auth.uid()
      AND p.nivel_admin IS NOT NULL
  ) INTO v_is_admin;

  IF NOT v_is_admin THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No autorizado');
  END IF;

  DELETE FROM chat.sala_voz_participante
   WHERE canal_id = p_canal_id;

  UPDATE chat.canal
     SET activo = false
   WHERE id = p_canal_id
     AND tipo = 'voz';
  GET DIAGNOSTICS v_rows = ROW_COUNT;

  IF v_rows = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No se encontro el canal de voz');
  END IF;

  RETURN jsonb_build_object('ok', true, 'archived_id', p_canal_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rpc_admin_archivar_academico(text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rpc_admin_archivar_canal_voz(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_admin_archivar_academico(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_admin_archivar_canal_voz(uuid) TO authenticated;
