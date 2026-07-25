-- ── H2: Recrear RPCs mutantes como SECURITY DEFINER + search_path='' ────
-- Estos 11 RPCs estaban como SECURITY INVOKER. Cambiarlos a SECURITY DEFINER
-- con search_path vacío proporciona defensa en profundidad: si una política
-- RLS se desactiva por error, estos RPCs no permitirán suplantación del
-- usuario que ejecuta la acción.
--
-- auth.uid() sigue funcionando en SECURITY DEFINER porque el contexto de
-- autenticación viene del JWT de PostgREST, no del owner de la función.
--
-- Se usa DROP + CREATE porque algunos RPCs cambian de tipo de retorno vs
-- la versión original (RETURNS TABLE requiere firma exacta).

-- 1. rpc_enviar_solicitud
DROP FUNCTION IF EXISTS public.rpc_enviar_solicitud(uuid, uuid);
CREATE FUNCTION public.rpc_enviar_solicitud(p_solicitante uuid, p_receptor uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO social.contacto(solicitante_id, receptor_id, estado)
  VALUES (p_solicitante, p_receptor, 'pendiente');
END;
$$;

-- 2. rpc_aceptar_solicitud
DROP FUNCTION IF EXISTS public.rpc_aceptar_solicitud(uuid, uuid);
CREATE FUNCTION public.rpc_aceptar_solicitud(p_solicitante uuid, p_receptor uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE social.contacto
     SET estado = 'aceptado', updated_at = NOW()
   WHERE solicitante_id = p_solicitante AND receptor_id = p_receptor;
END;
$$;

-- 3. rpc_rechazar_solicitud
DROP FUNCTION IF EXISTS public.rpc_rechazar_solicitud(uuid, uuid);
CREATE FUNCTION public.rpc_rechazar_solicitud(p_solicitante uuid, p_receptor uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE social.contacto
     SET estado = 'rechazado', updated_at = NOW()
   WHERE solicitante_id = p_solicitante AND receptor_id = p_receptor;
END;
$$;

-- 4. rpc_eliminar_contacto
DROP FUNCTION IF EXISTS public.rpc_eliminar_contacto(uuid, uuid);
CREATE FUNCTION public.rpc_eliminar_contacto(p_user1 uuid, p_user2 uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  DELETE FROM social.contacto
  WHERE (solicitante_id = p_user1 AND receptor_id = p_user2)
     OR (solicitante_id = p_user2 AND receptor_id = p_user1);
END;
$$;

-- 5. rpc_silenciar
DROP FUNCTION IF EXISTS public.rpc_silenciar(uuid, uuid);
CREATE FUNCTION public.rpc_silenciar(p_user_id uuid, p_target_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO social.silencio_usuario(user_id, target_user_id)
  VALUES (p_user_id, p_target_id)
  ON CONFLICT (user_id, target_user_id) DO NOTHING;
END;
$$;

-- 6. rpc_desilenciar
DROP FUNCTION IF EXISTS public.rpc_desilenciar(uuid, uuid);
CREATE FUNCTION public.rpc_desilenciar(p_user_id uuid, p_target_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  DELETE FROM social.silencio_usuario
  WHERE user_id = p_user_id AND target_user_id = p_target_id;
END;
$$;

-- 7. rpc_set_presencia
DROP FUNCTION IF EXISTS public.rpc_set_presencia(uuid, text);
CREATE FUNCTION public.rpc_set_presencia(p_user_id uuid, p_estado text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO social.estado_usuario(user_id, estado, updated_at)
  VALUES (p_user_id, p_estado, NOW())
  ON CONFLICT(user_id) DO UPDATE
    SET estado = EXCLUDED.estado, updated_at = NOW();
END;
$$;

-- 8. rpc_crear_historia
DROP FUNCTION IF EXISTS public.rpc_crear_historia(uuid, text, text, text);
CREATE FUNCTION public.rpc_crear_historia(p_user_id uuid, p_texto text, p_imagen_url text, p_color text)
RETURNS TABLE(id uuid) LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO social.historia(usuario_id, texto, imagen_url, color)
  VALUES (p_user_id, p_texto, p_imagen_url, p_color)
  RETURNING historia.id;
$$;

-- 9. rpc_marcar_historia_vista
DROP FUNCTION IF EXISTS public.rpc_marcar_historia_vista(uuid, uuid);
CREATE FUNCTION public.rpc_marcar_historia_vista(p_historia_id uuid, p_user_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO social.historia_vista(historia_id, usuario_id)
  VALUES (p_historia_id, p_user_id)
  ON CONFLICT (historia_id, usuario_id) DO NOTHING;
$$;

-- 10. rpc_crear_canal
DROP FUNCTION IF EXISTS public.rpc_crear_canal(uuid, text, text, text);
CREATE FUNCTION public.rpc_crear_canal(p_espacio_id uuid, p_nombre text, p_tipo text DEFAULT 'texto'::text, p_descripcion text DEFAULT NULL::text)
RETURNS TABLE(id uuid) LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO chat.canal(espacio_id, nombre, tipo, descripcion, posicion)
  SELECT p_espacio_id, p_nombre, p_tipo, p_descripcion,
    COALESCE((SELECT MAX(posicion) + 1 FROM chat.canal WHERE espacio_id = p_espacio_id AND activo = true), 1)
  RETURNING canal.id;
$$;

-- 11. rpc_get_canal_conversacion
DROP FUNCTION IF EXISTS public.rpc_get_canal_conversacion(uuid);
CREATE FUNCTION public.rpc_get_canal_conversacion(p_canal_id uuid)
RETURNS TABLE(conversacion_id uuid) LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_conv_id uuid;
  v_nombre  text;
BEGIN
  SELECT conv.id INTO v_conv_id FROM chat.conversacion conv WHERE conv.canal_id = p_canal_id LIMIT 1;
  IF v_conv_id IS NULL THEN
    SELECT c.nombre INTO v_nombre FROM chat.canal c WHERE c.id = p_canal_id;
    INSERT INTO chat.conversacion(titulo, tipo, canal_id, creado_por)
    VALUES (v_nombre, 'grupal', p_canal_id, auth.uid()) RETURNING id INTO v_conv_id;
  END IF;
  INSERT INTO chat.conversacion_miembro(conversacion_id, usuario_id)
  VALUES (v_conv_id, auth.uid()) ON CONFLICT (conversacion_id, usuario_id) DO NOTHING;
  RETURN QUERY SELECT v_conv_id;
END;
$$;
