-- Unichat: permitir que propietario/admin de servidor edite o archive su servidor.
-- No borra datos fisicamente; el "eliminar" de UI hace soft-delete con activo = false.

CREATE OR REPLACE FUNCTION public.rpc_get_espacio_detalle(p_espacio_id uuid)
RETURNS TABLE (
  id uuid,
  nombre text,
  descripcion text,
  icono_texto text,
  color_hex text,
  tipo text,
  privacidad text,
  creado_por uuid,
  mi_rol text
)
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$
  SELECT
    e.id,
    e.nombre,
    e.descripcion,
    COALESCE(e.icono_texto, UPPER(LEFT(e.nombre, 2))) AS icono_texto,
    COALESCE(e.color_hex, '#6c8ef5') AS color_hex,
    e.tipo,
    COALESCE(e.privacidad, 'abierto') AS privacidad,
    e.creado_por,
    em.rol AS mi_rol
  FROM chat.espacio e
  LEFT JOIN chat.espacio_miembro em
    ON em.espacio_id = e.id
   AND em.usuario_id = auth.uid()
  WHERE e.id = p_espacio_id
    AND e.activo = true;
$function$;

CREATE OR REPLACE FUNCTION public.rpc_update_espacio_admin(
  p_espacio_id uuid,
  p_nombre text,
  p_descripcion text DEFAULT NULL,
  p_icono_texto text DEFAULT NULL,
  p_color_hex text DEFAULT NULL,
  p_privacidad text DEFAULT 'abierto'
)
RETURNS TABLE (
  id uuid,
  nombre text,
  descripcion text,
  icono_texto text,
  color_hex text,
  tipo text,
  privacidad text,
  creado_por uuid,
  mi_rol text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;

  IF length(trim(COALESCE(p_nombre, ''))) < 2 THEN
    RAISE EXCEPTION 'El nombre del servidor debe tener al menos 2 caracteres';
  END IF;

  IF p_privacidad NOT IN ('abierto', 'privado') THEN
    RAISE EXCEPTION 'Privacidad invalida';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM chat.espacio e
    WHERE e.id = p_espacio_id
      AND e.activo = true
      AND (
        e.creado_por = v_user_id
        OR EXISTS (
          SELECT 1
          FROM chat.espacio_miembro em
          WHERE em.espacio_id = e.id
            AND em.usuario_id = v_user_id
            AND em.rol IN ('propietario', 'admin')
        )
      )
  ) THEN
    RAISE EXCEPTION 'No tienes permiso para editar este servidor';
  END IF;

  UPDATE chat.espacio e
  SET
    nombre = trim(p_nombre),
    descripcion = NULLIF(trim(COALESCE(p_descripcion, '')), ''),
    icono_texto = NULLIF(UPPER(LEFT(trim(COALESCE(p_icono_texto, '')), 2)), ''),
    color_hex = COALESCE(NULLIF(trim(COALESCE(p_color_hex, '')), ''), '#6c8ef5'),
    privacidad = p_privacidad,
    updated_at = now()
  WHERE e.id = p_espacio_id
    AND e.activo = true;

  RETURN QUERY
  SELECT
    e.id,
    e.nombre,
    e.descripcion,
    COALESCE(e.icono_texto, UPPER(LEFT(e.nombre, 2))) AS icono_texto,
    COALESCE(e.color_hex, '#6c8ef5') AS color_hex,
    e.tipo,
    COALESCE(e.privacidad, 'abierto') AS privacidad,
    e.creado_por,
    em.rol AS mi_rol
  FROM chat.espacio e
  LEFT JOIN chat.espacio_miembro em
    ON em.espacio_id = e.id
   AND em.usuario_id = v_user_id
  WHERE e.id = p_espacio_id
    AND e.activo = true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.rpc_archivar_espacio_admin(p_espacio_id uuid)
RETURNS TABLE (ok boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No autenticado';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM chat.espacio e
    WHERE e.id = p_espacio_id
      AND e.activo = true
      AND (
        e.creado_por = v_user_id
        OR EXISTS (
          SELECT 1
          FROM chat.espacio_miembro em
          WHERE em.espacio_id = e.id
            AND em.usuario_id = v_user_id
            AND em.rol IN ('propietario', 'admin')
        )
      )
  ) THEN
    RAISE EXCEPTION 'No tienes permiso para eliminar este servidor';
  END IF;

  UPDATE chat.conversacion conv
  SET archived_at = now()
  FROM chat.canal c
  WHERE c.espacio_id = p_espacio_id
    AND conv.canal_id = c.id
    AND conv.archived_at IS NULL;

  UPDATE chat.canal c
  SET activo = false
  WHERE c.espacio_id = p_espacio_id;

  UPDATE chat.invitacion_espacio inv
  SET activo = false,
      updated_at = now()
  WHERE inv.espacio_id = p_espacio_id;

  UPDATE chat.espacio e
  SET activo = false,
      updated_at = now()
  WHERE e.id = p_espacio_id
    AND e.activo = true;

  RETURN QUERY SELECT true;
END;
$function$;

REVOKE ALL ON FUNCTION public.rpc_update_espacio_admin(uuid, text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rpc_archivar_espacio_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rpc_update_espacio_admin(uuid, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_archivar_espacio_admin(uuid) TO authenticated;
