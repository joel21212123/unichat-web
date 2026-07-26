-- Rol "Soporte Técnico": funciones SECURITY DEFINER
-- Mismo patrón de hardening que las RPCs existentes (SET search_path fijo).

-- ============================================================
-- 0. Notificación cross-user (uso interno únicamente, no se
--    otorga EXECUTE a authenticated/anon: solo la pueden invocar
--    otras funciones SECURITY DEFINER de este archivo).
-- ============================================================
CREATE OR REPLACE FUNCTION ops.notificar_ticket(
  p_ticket_id uuid,
  p_destinatario_id uuid,
  p_titulo text,
  p_cuerpo text
) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public', 'ops', 'chat', 'identity', 'security'
AS $$
BEGIN
  INSERT INTO identity.notificacion (usuario_id, tipo, titulo, cuerpo, entidad_tipo, entidad_id)
  VALUES (p_destinatario_id, 'mensaje', p_titulo, p_cuerpo, 'ticket_soporte', p_ticket_id::text);
EXCEPTION WHEN OTHERS THEN
  -- Nunca debe tumbar el flujo principal por un fallo de notificación
  NULL;
END;
$$;
REVOKE ALL ON FUNCTION ops.notificar_ticket(uuid, uuid, text, text) FROM PUBLIC, authenticated, anon;

-- ============================================================
-- 1. Crear caso de soporte (ticket o solicitud) — usuario final
-- ============================================================
CREATE OR REPLACE FUNCTION ops.crear_caso_soporte(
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

-- ============================================================
-- 2. Marcar leído (auto-asignación + código + primer mensaje)
-- ============================================================
CREATE OR REPLACE FUNCTION ops.soporte_marcar_leido(p_ticket_id uuid)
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
    -- idempotente: ya lo leyó este mismo agente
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

-- ============================================================
-- 3. Reasignar
-- ============================================================
CREATE OR REPLACE FUNCTION ops.soporte_reasignar(p_ticket_id uuid, p_nuevo_agente_id uuid)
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

-- ============================================================
-- 4. Cerrar ticket (solo agente asignado)
-- ============================================================
CREATE OR REPLACE FUNCTION ops.soporte_cerrar_ticket(p_ticket_id uuid, p_motivo text DEFAULT NULL)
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

-- ============================================================
-- 5. Auto-cierre por inactividad (3 días) — objetivo de pg_cron
-- ============================================================
CREATE OR REPLACE FUNCTION ops.soporte_auto_cerrar_inactivos()
RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public', 'ops', 'chat', 'identity', 'security'
AS $$
DECLARE
  v_row ops.ticket_soporte%ROWTYPE;
BEGIN
  FOR v_row IN
    SELECT * FROM ops.ticket_soporte
    WHERE via_soporte AND tipo_solicitud IS NULL AND estado_soporte = 'leido'
      AND ultima_actividad_usuario_at IS NOT NULL
      AND ultima_actividad_usuario_at < now() - interval '3 days'
  LOOP
    UPDATE ops.ticket_soporte SET estado_soporte = 'resuelto', resuelto_at = now(), updated_at = now() WHERE id = v_row.id;

    IF v_row.conversacion_id IS NOT NULL THEN
      INSERT INTO chat.mensaje (conversacion_id, remitente_id, tipo, metadata_json)
      VALUES (v_row.conversacion_id, NULL, 'sistema', jsonb_build_object('text', 'Este ticket se cerró automáticamente por 3 días de inactividad.', 'kind', 'auto_cerrado'));
    END IF;

    IF v_row.usuario_id IS NOT NULL THEN
      PERFORM ops.notificar_ticket(v_row.id, v_row.usuario_id, 'Ticket cerrado por inactividad', 'Tu ticket se cerró automáticamente tras 3 días sin respuesta.');
    END IF;

    INSERT INTO security.auditoria (actor_id, accion, entidad, entidad_id, detalle_json)
    VALUES (NULL, 'ticket_auto_cerrado', 'ticket_soporte', v_row.id::text, '{}'::jsonb);
  END LOOP;
END;
$$;

-- ============================================================
-- 6. Resolver solicitud (aprobar/rechazar) — agente asignado
-- ============================================================
CREATE OR REPLACE FUNCTION ops.soporte_resolver_solicitud(p_ticket_id uuid, p_decision text, p_comentario text DEFAULT NULL)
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

-- ============================================================
-- 7. Admin Universitario resuelve solicitud derivada (suspensión/reactivación)
-- ============================================================
CREATE OR REPLACE FUNCTION ops.admin_uni_resolver_derivada(p_ticket_id uuid, p_decision text)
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

-- ============================================================
-- 8. Admin Universitario resuelve eliminación definitiva
-- ============================================================
CREATE OR REPLACE FUNCTION ops.admin_uni_resolver_eliminacion(p_ticket_id uuid, p_decision text)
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

  -- Aprobado: mensaje final antes de ejecutar el borrado definitivo (después el usuario ya no existirá)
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

-- ============================================================
-- 9. Vencimiento de espera de 30 días de eliminación — objetivo de pg_cron
-- ============================================================
CREATE OR REPLACE FUNCTION ops.cron_derivar_eliminaciones_vencidas()
RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path TO 'public', 'ops', 'chat', 'identity', 'security'
AS $$
DECLARE
  v_row ops.ticket_soporte%ROWTYPE;
BEGIN
  FOR v_row IN
    SELECT * FROM ops.ticket_soporte
    WHERE tipo_solicitud = 'eliminacion' AND eliminacion_ejecuta_en IS NOT NULL
      AND eliminacion_ejecuta_en <= now() AND NOT derivado_admin_uni
  LOOP
    UPDATE ops.ticket_soporte SET derivado_admin_uni = true, derivado_admin_uni_at = now(), updated_at = now() WHERE id = v_row.id;

    IF v_row.conversacion_id IS NOT NULL THEN
      INSERT INTO chat.mensaje (conversacion_id, remitente_id, tipo, metadata_json)
      VALUES (v_row.conversacion_id, NULL, 'sistema', jsonb_build_object('text', 'El periodo de espera de 30 días concluyó; tu solicitud fue enviada a Admin Universitario para revisión final.', 'kind', 'eliminacion_derivada'));
    END IF;

    IF v_row.usuario_id IS NOT NULL THEN
      PERFORM ops.notificar_ticket(v_row.id, v_row.usuario_id, 'Solicitud de eliminación en revisión final', 'Tu solicitud pasó a revisión de Admin Universitario.');
    END IF;

    INSERT INTO security.auditoria (actor_id, accion, entidad, entidad_id, detalle_json)
    VALUES (NULL, 'eliminacion_derivada_por_vencimiento', 'ticket_soporte', v_row.id::text, '{}'::jsonb);
  END LOOP;
END;
$$;
