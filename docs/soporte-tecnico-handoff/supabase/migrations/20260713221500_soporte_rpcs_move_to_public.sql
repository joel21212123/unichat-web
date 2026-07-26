-- FIX: PostgREST solo expone RPCs vía supabase.rpc() desde el schema 'public'
-- (igual que eliminar_usuario_definitivo/suspender_usuario/reactivar_usuario/
-- rpc_crear_dm, que ya viven en public). Las 7 funciones que el cliente llama
-- directamente se movieron por error al schema 'ops' — el cliente recibía
-- "Could not find the function public.crear_caso_soporte(...) in the schema
-- cache". Se recrean en public (mismo cuerpo, mismas llamadas internas
-- schema-calificadas a ops.notificar_ticket etc.) y se eliminan las copias
-- en ops para no dejar código duplicado.

CREATE OR REPLACE FUNCTION public.crear_caso_soporte(
  p_asunto text,
  p_descripcion text,
  p_categoria text DEFAULT 'general',
  p_tipo_solicitud text DEFAULT NULL
) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public', 'ops', 'chat', 'identity', 'security'
AS $$
DECLARE
  v_ticket_id uuid;
  v_conversacion_id uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM identity.usuario_base WHERE id = auth.uid() AND rol IN ('Alumno', 'Docente')
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No autorizado');
  END IF;

  INSERT INTO ops.ticket_soporte (usuario_id, asunto, descripcion, categoria, tipo_solicitud, via_soporte, estado_soporte)
  VALUES (auth.uid(), p_asunto, p_descripcion, p_categoria, p_tipo_solicitud, true, 'no_leido')
  RETURNING id INTO v_ticket_id;

  INSERT INTO chat.conversacion (titulo, tipo, creado_por, chat_habilitado)
  VALUES (p_asunto, 'soporte', auth.uid(), true)
  RETURNING id INTO v_conversacion_id;

  INSERT INTO chat.conversacion_miembro (conversacion_id, usuario_id)
  VALUES (v_conversacion_id, auth.uid());

  UPDATE ops.ticket_soporte SET conversacion_id = v_conversacion_id WHERE id = v_ticket_id;

  INSERT INTO security.auditoria (actor_id, accion, entidad, entidad_id, detalle_json)
  VALUES (auth.uid(), 'caso_creado', 'ticket_soporte', v_ticket_id::text, jsonb_build_object('tipo_solicitud', p_tipo_solicitud));

  RETURN jsonb_build_object('ok', true, 'ticket_id', v_ticket_id, 'conversacion_id', v_conversacion_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.soporte_marcar_leido(p_ticket_id uuid)
RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public', 'ops', 'chat', 'identity', 'security'
AS $$
DECLARE
  v_ticket ops.ticket_soporte%ROWTYPE;
  v_charset text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  v_codigo text;
  v_attempts int := 0;
  i int;
BEGIN
  IF NOT identity.is_soporte() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No autorizado');
  END IF;

  SELECT * INTO v_ticket FROM ops.ticket_soporte WHERE id = p_ticket_id AND via_soporte FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Caso no encontrado');
  END IF;

  IF v_ticket.asignado_a IS NOT NULL AND v_ticket.asignado_a <> auth.uid() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Ya asignado a otro agente', 'asignado_a', v_ticket.asignado_a);
  END IF;

  IF v_ticket.asignado_a = auth.uid() THEN
    RETURN jsonb_build_object('ok', true, 'codigo_seguimiento', v_ticket.codigo_seguimiento, 'ya_asignado', true);
  END IF;

  LOOP
    v_codigo := '';
    FOR i IN 1..7 LOOP
      v_codigo := v_codigo || substr(v_charset, floor(random() * 36)::int + 1, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM ops.ticket_soporte WHERE codigo_seguimiento = v_codigo);
    v_attempts := v_attempts + 1;
    IF v_attempts > 10 THEN
      RAISE EXCEPTION 'No se pudo generar un código único de seguimiento';
    END IF;
  END LOOP;

  UPDATE ops.ticket_soporte
    SET asignado_a = auth.uid(), estado_soporte = 'leido', leido_en = now(),
        codigo_seguimiento = v_codigo, updated_at = now()
    WHERE id = p_ticket_id;

  IF v_ticket.conversacion_id IS NOT NULL THEN
    INSERT INTO chat.mensaje (conversacion_id, remitente_id, tipo, metadata_json)
    VALUES (
      v_ticket.conversacion_id, NULL, 'sistema',
      jsonb_build_object(
        'text', 'Tu caso fue leído por soporte. Código de seguimiento: ' || v_codigo,
        'kind', 'first_read', 'codigo', v_codigo
      )
    );
    UPDATE chat.conversacion SET titulo = 'Caso #' || v_codigo WHERE id = v_ticket.conversacion_id;
  END IF;

  IF v_ticket.usuario_id IS NOT NULL THEN
    PERFORM ops.notificar_ticket(p_ticket_id, v_ticket.usuario_id, 'Tu caso fue leído', 'Código de seguimiento: ' || v_codigo);
  END IF;

  INSERT INTO security.auditoria (actor_id, accion, entidad, entidad_id, detalle_json)
  VALUES (auth.uid(), 'ticket_leido', 'ticket_soporte', p_ticket_id::text, jsonb_build_object('codigo', v_codigo));

  RETURN jsonb_build_object('ok', true, 'codigo_seguimiento', v_codigo);
END;
$$;

CREATE OR REPLACE FUNCTION public.soporte_reasignar(p_ticket_id uuid, p_nuevo_agente_id uuid)
RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public', 'ops', 'chat', 'identity', 'security'
AS $$
DECLARE
  v_ticket ops.ticket_soporte%ROWTYPE;
BEGIN
  SELECT * INTO v_ticket FROM ops.ticket_soporte WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Caso no encontrado');
  END IF;
  IF v_ticket.asignado_a IS DISTINCT FROM auth.uid() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Solo el agente asignado puede reasignar');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM identity.usuario_base WHERE id = p_nuevo_agente_id AND rol = 'Soporte') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'El destino no es un agente de soporte válido');
  END IF;

  UPDATE ops.ticket_soporte
    SET asignado_a = p_nuevo_agente_id, reasignado_de = auth.uid(), updated_at = now()
    WHERE id = p_ticket_id;

  IF v_ticket.conversacion_id IS NOT NULL THEN
    INSERT INTO chat.mensaje (conversacion_id, remitente_id, tipo, metadata_json)
    VALUES (v_ticket.conversacion_id, NULL, 'sistema', jsonb_build_object('text', 'Tu caso fue reasignado a otro agente de soporte.', 'kind', 'reasignado'));
  END IF;

  PERFORM ops.notificar_ticket(p_ticket_id, p_nuevo_agente_id, 'Caso reasignado a ti', 'Se te asignó el caso #' || COALESCE(v_ticket.codigo_seguimiento, ''));
  IF v_ticket.usuario_id IS NOT NULL THEN
    PERFORM ops.notificar_ticket(p_ticket_id, v_ticket.usuario_id, 'Tu caso fue reasignado', 'Un nuevo agente de soporte atenderá tu caso.');
  END IF;

  INSERT INTO security.auditoria (actor_id, accion, entidad, entidad_id, detalle_json)
  VALUES (auth.uid(), 'ticket_reasignado', 'ticket_soporte', p_ticket_id::text, jsonb_build_object('nuevo_agente', p_nuevo_agente_id));

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.soporte_cerrar_ticket(p_ticket_id uuid, p_motivo text DEFAULT NULL)
RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public', 'ops', 'chat', 'identity', 'security'
AS $$
DECLARE
  v_ticket ops.ticket_soporte%ROWTYPE;
BEGIN
  SELECT * INTO v_ticket FROM ops.ticket_soporte WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Caso no encontrado');
  END IF;
  IF v_ticket.asignado_a IS DISTINCT FROM auth.uid() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Solo el agente asignado puede cerrar el caso');
  END IF;

  UPDATE ops.ticket_soporte SET estado_soporte = 'resuelto', resuelto_at = now(), updated_at = now() WHERE id = p_ticket_id;

  IF v_ticket.conversacion_id IS NOT NULL THEN
    INSERT INTO chat.mensaje (conversacion_id, remitente_id, tipo, metadata_json)
    VALUES (v_ticket.conversacion_id, NULL, 'sistema', jsonb_build_object('text', 'Caso cerrado por soporte.' || CASE WHEN p_motivo IS NOT NULL THEN ' Motivo: ' || p_motivo ELSE '' END, 'kind', 'cerrado'));
  END IF;

  IF v_ticket.usuario_id IS NOT NULL THEN
    PERFORM ops.notificar_ticket(p_ticket_id, v_ticket.usuario_id, 'Tu caso fue cerrado', 'Soporte marcó tu caso como resuelto.');
  END IF;

  INSERT INTO security.auditoria (actor_id, accion, entidad, entidad_id, detalle_json)
  VALUES (auth.uid(), 'ticket_cerrado', 'ticket_soporte', p_ticket_id::text, jsonb_build_object('motivo', p_motivo));

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.soporte_resolver_solicitud(p_ticket_id uuid, p_decision text, p_comentario text DEFAULT NULL)
RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public', 'ops', 'chat', 'identity', 'security'
AS $$
DECLARE
  v_ticket ops.ticket_soporte%ROWTYPE;
  v_msg text;
BEGIN
  IF p_decision NOT IN ('aprobar', 'rechazar') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Decisión inválida');
  END IF;

  SELECT * INTO v_ticket FROM ops.ticket_soporte WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND OR v_ticket.tipo_solicitud IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Solicitud no encontrada');
  END IF;
  IF v_ticket.asignado_a IS DISTINCT FROM auth.uid() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Solo el agente asignado puede resolver');
  END IF;

  IF p_decision = 'rechazar' THEN
    UPDATE ops.ticket_soporte SET estado_soporte = 'resuelto', resuelto_at = now(), updated_at = now() WHERE id = p_ticket_id;
    v_msg := 'Tu solicitud fue rechazada.' || CASE WHEN p_comentario IS NOT NULL THEN ' Motivo: ' || p_comentario ELSE '' END;
    INSERT INTO security.auditoria (actor_id, accion, entidad, entidad_id, detalle_json)
    VALUES (auth.uid(), 'solicitud_rechazada', 'ticket_soporte', p_ticket_id::text, jsonb_build_object('comentario', p_comentario));
  ELSIF v_ticket.tipo_solicitud IN ('suspension', 'reactivacion') THEN
    UPDATE ops.ticket_soporte SET derivado_admin_uni = true, derivado_admin_uni_at = now(), updated_at = now() WHERE id = p_ticket_id;
    v_msg := 'Tu solicitud fue aprobada por soporte y derivada a Admin Universitario para la acción final.';
    INSERT INTO security.auditoria (actor_id, accion, entidad, entidad_id, detalle_json)
    VALUES (auth.uid(), 'solicitud_derivada_admin_uni', 'ticket_soporte', p_ticket_id::text, jsonb_build_object('tipo_solicitud', v_ticket.tipo_solicitud));
  ELSIF v_ticket.tipo_solicitud = 'eliminacion' THEN
    UPDATE ops.ticket_soporte SET eliminacion_ejecuta_en = now() + interval '30 days', updated_at = now() WHERE id = p_ticket_id;
    v_msg := 'Tu solicitud de eliminación de cuenta fue aprobada. Se ejecutará automáticamente en 30 días si no hay cambios.';
    INSERT INTO security.auditoria (actor_id, accion, entidad, entidad_id, detalle_json)
    VALUES (auth.uid(), 'solicitud_aprobada', 'ticket_soporte', p_ticket_id::text, jsonb_build_object('tipo_solicitud', v_ticket.tipo_solicitud));
  ELSE
    RETURN jsonb_build_object('ok', false, 'error', 'Tipo de solicitud no soportado');
  END IF;

  IF v_ticket.conversacion_id IS NOT NULL THEN
    INSERT INTO chat.mensaje (conversacion_id, remitente_id, tipo, metadata_json)
    VALUES (v_ticket.conversacion_id, NULL, 'sistema', jsonb_build_object('text', v_msg, 'kind', 'solicitud_' || p_decision));
  END IF;
  IF v_ticket.usuario_id IS NOT NULL THEN
    PERFORM ops.notificar_ticket(p_ticket_id, v_ticket.usuario_id, 'Actualización de tu solicitud', v_msg);
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_uni_resolver_derivada(p_ticket_id uuid, p_decision text)
RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public', 'ops', 'chat', 'identity', 'security'
AS $$
DECLARE
  v_ticket ops.ticket_soporte%ROWTYPE;
  v_msg text;
  v_result jsonb;
BEGIN
  IF NOT identity.is_admin() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No autorizado');
  END IF;
  IF p_decision NOT IN ('aprobar', 'rechazar') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Decisión inválida');
  END IF;

  SELECT * INTO v_ticket FROM ops.ticket_soporte WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND OR NOT v_ticket.derivado_admin_uni OR v_ticket.tipo_solicitud NOT IN ('suspension', 'reactivacion') OR v_ticket.accion_ejecutada THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Solicitud derivada no encontrada o ya resuelta');
  END IF;

  IF p_decision = 'aprobar' THEN
    IF v_ticket.tipo_solicitud = 'suspension' THEN
      v_result := public.suspender_usuario(v_ticket.usuario_id);
    ELSE
      v_result := public.reactivar_usuario(v_ticket.usuario_id);
    END IF;
    IF NOT (v_result->>'ok')::boolean THEN
      RETURN v_result;
    END IF;
    v_msg := 'Tu solicitud fue aprobada y ejecutada por administración.';
    UPDATE ops.ticket_soporte SET accion_ejecutada = true, estado_soporte = 'resuelto', resuelto_at = now(), updated_at = now() WHERE id = p_ticket_id;
    INSERT INTO security.auditoria (actor_id, accion, entidad, entidad_id, detalle_json)
    VALUES (auth.uid(), 'cuenta_' || v_ticket.tipo_solicitud || '_ejecutada', 'ticket_soporte', p_ticket_id::text, jsonb_build_object('usuario_id', v_ticket.usuario_id));
  ELSE
    v_msg := 'Tu solicitud fue rechazada por administración.';
    UPDATE ops.ticket_soporte SET estado_soporte = 'resuelto', resuelto_at = now(), updated_at = now() WHERE id = p_ticket_id;
    INSERT INTO security.auditoria (actor_id, accion, entidad, entidad_id, detalle_json)
    VALUES (auth.uid(), 'solicitud_rechazada_admin_uni', 'ticket_soporte', p_ticket_id::text, '{}'::jsonb);
  END IF;

  IF v_ticket.conversacion_id IS NOT NULL THEN
    INSERT INTO chat.mensaje (conversacion_id, remitente_id, tipo, metadata_json)
    VALUES (v_ticket.conversacion_id, NULL, 'sistema', jsonb_build_object('text', v_msg, 'kind', 'admin_uni_' || p_decision));
  END IF;
  IF v_ticket.usuario_id IS NOT NULL THEN
    PERFORM ops.notificar_ticket(p_ticket_id, v_ticket.usuario_id, 'Decisión de administración', v_msg);
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_uni_resolver_eliminacion(p_ticket_id uuid, p_decision text)
RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public', 'ops', 'chat', 'identity', 'security'
AS $$
DECLARE
  v_ticket ops.ticket_soporte%ROWTYPE;
  v_usuario_id uuid;
  v_result jsonb;
BEGIN
  IF NOT identity.is_admin() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No autorizado');
  END IF;
  IF p_decision NOT IN ('aprobar', 'rechazar') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Decisión inválida');
  END IF;

  SELECT * INTO v_ticket FROM ops.ticket_soporte WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND OR NOT v_ticket.derivado_admin_uni OR v_ticket.tipo_solicitud <> 'eliminacion' OR v_ticket.accion_ejecutada THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Solicitud de eliminación no encontrada o ya resuelta');
  END IF;
  v_usuario_id := v_ticket.usuario_id;

  IF p_decision = 'rechazar' THEN
    IF v_ticket.conversacion_id IS NOT NULL THEN
      INSERT INTO chat.mensaje (conversacion_id, remitente_id, tipo, metadata_json)
      VALUES (v_ticket.conversacion_id, NULL, 'sistema', jsonb_build_object('text', 'Tu solicitud de eliminación de cuenta fue rechazada por administración.', 'kind', 'eliminacion_rechazada'));
    END IF;
    IF v_usuario_id IS NOT NULL THEN
      PERFORM ops.notificar_ticket(p_ticket_id, v_usuario_id, 'Solicitud de eliminación rechazada', 'Administración rechazó tu solicitud de eliminación de cuenta.');
    END IF;
    UPDATE ops.ticket_soporte
      SET estado_soporte = 'resuelto', resuelto_at = now(), eliminacion_ejecuta_en = NULL, updated_at = now()
      WHERE id = p_ticket_id;
    INSERT INTO security.auditoria (actor_id, accion, entidad, entidad_id, detalle_json)
    VALUES (auth.uid(), 'cuenta_eliminacion_rechazada', 'ticket_soporte', p_ticket_id::text, jsonb_build_object('usuario_id', v_usuario_id));
    RETURN jsonb_build_object('ok', true);
  END IF;

  IF v_ticket.conversacion_id IS NOT NULL THEN
    INSERT INTO chat.mensaje (conversacion_id, remitente_id, tipo, metadata_json)
    VALUES (v_ticket.conversacion_id, NULL, 'sistema', jsonb_build_object('text', 'Tu solicitud de eliminación de cuenta fue aprobada. La cuenta será eliminada definitivamente.', 'kind', 'eliminacion_aprobada'));
  END IF;

  UPDATE ops.ticket_soporte
    SET accion_ejecutada = true, estado_soporte = 'resuelto', resuelto_at = now(), eliminacion_ejecuta_en = NULL, updated_at = now()
    WHERE id = p_ticket_id;

  INSERT INTO security.auditoria (actor_id, accion, entidad, entidad_id, detalle_json)
  VALUES (auth.uid(), 'cuenta_eliminacion_ejecutada', 'ticket_soporte', p_ticket_id::text, jsonb_build_object('usuario_id', v_usuario_id));

  IF v_usuario_id IS NOT NULL THEN
    v_result := public.eliminar_usuario_definitivo(v_usuario_id);
    IF NOT (v_result->>'ok')::boolean THEN
      RETURN v_result;
    END IF;
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- Eliminar las copias duplicadas en ops (quedan solo notificar_ticket,
-- soporte_auto_cerrar_inactivos y cron_derivar_eliminaciones_vencidas,
-- que no se llaman vía supabase.rpc() desde el cliente).
DROP FUNCTION IF EXISTS ops.crear_caso_soporte(text, text, text, text);
DROP FUNCTION IF EXISTS ops.soporte_marcar_leido(uuid);
DROP FUNCTION IF EXISTS ops.soporte_reasignar(uuid, uuid);
DROP FUNCTION IF EXISTS ops.soporte_cerrar_ticket(uuid, text);
DROP FUNCTION IF EXISTS ops.soporte_resolver_solicitud(uuid, text, text);
DROP FUNCTION IF EXISTS ops.admin_uni_resolver_derivada(uuid, text);
DROP FUNCTION IF EXISTS ops.admin_uni_resolver_eliminacion(uuid, text);
