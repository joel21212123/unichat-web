-- Rol "Soporte Técnico": políticas RLS
-- Usa identity.is_soporte() (creada en la migración anterior).
-- No se tocan las políticas legacy existentes (nivel_admin IS NOT NULL) — se agregan
-- políticas PERMISSIVE nuevas (se combinan con OR) y una RESTRICTIVE puntual para
-- restringir quién puede crear tickets/solicitudes como usuario final.

-- 1. ops.ticket_soporte: restringir creación a Alumno/Docente (RESTRICTIVE:
--    se aplica encima de TODAS las políticas permisivas de INSERT existentes,
--    incluyendo las duplicadas legacy "ticket_insert_own" / "usuarios pueden crear sus tickets").
CREATE POLICY ts_insert_restrict_rol_final
  ON ops.ticket_soporte
  AS RESTRICTIVE
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM identity.usuario_base
      WHERE id = auth.uid() AND rol IN ('Alumno', 'Docente')
    )
  );

-- 2. ops.ticket_soporte: soporte ve todos los casos vía-soporte (bandeja + historial)
CREATE POLICY ts_select_soporte
  ON ops.ticket_soporte
  FOR SELECT
  USING (via_soporte AND identity.is_soporte());

-- 3. chat.conversacion: soporte ve cualquier conversación de soporte sin ser miembro
CREATE POLICY conv_select_soporte
  ON chat.conversacion
  FOR SELECT
  USING (tipo = 'soporte' AND identity.is_soporte());

-- 4. chat.conversacion_miembro: soporte ve la membresía (el usuario final) de conversaciones de soporte
CREATE POLICY cm_select_soporte
  ON chat.conversacion_miembro
  FOR SELECT
  USING (
    identity.is_soporte()
    AND EXISTS (
      SELECT 1 FROM chat.conversacion c
      WHERE c.id = conversacion_miembro.conversacion_id AND c.tipo = 'soporte'
    )
  );

-- 5. chat.mensaje: soporte lee cualquier conversación de soporte
CREATE POLICY msg_select_soporte
  ON chat.mensaje
  FOR SELECT
  USING (
    identity.is_soporte()
    AND EXISTS (
      SELECT 1 FROM chat.conversacion c
      WHERE c.id = mensaje.conversacion_id AND c.tipo = 'soporte'
    )
  );

-- 6. chat.mensaje: solo el agente ASIGNADO puede escribir, y solo si el caso no está resuelto
CREATE POLICY msg_insert_soporte_asignado
  ON chat.mensaje
  FOR INSERT
  WITH CHECK (
    remitente_id = auth.uid()
    AND identity.is_soporte()
    AND EXISTS (
      SELECT 1 FROM ops.ticket_soporte t
      WHERE t.conversacion_id = mensaje.conversacion_id
        AND t.asignado_a = auth.uid()
        AND t.estado_soporte <> 'resuelto'
    )
  );

-- 7. chat.mensaje: el usuario final no puede responder si su caso ya está resuelto
--    (se reemplaza msg_insert_member agregando esa condición extra; el resto queda igual).
DROP POLICY IF EXISTS msg_insert_member ON chat.mensaje;
CREATE POLICY msg_insert_member
  ON chat.mensaje
  FOR INSERT
  WITH CHECK (
    remitente_id = auth.uid()
    AND conversacion_id IN (
      SELECT conversacion_miembro.conversacion_id FROM chat.conversacion_miembro
      WHERE conversacion_miembro.usuario_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM chat.conversacion c
      WHERE c.id = mensaje.conversacion_id AND c.chat_habilitado
    )
    AND (
      NOT EXISTS (
        SELECT 1 FROM chat.conversacion c2
        WHERE c2.id = mensaje.conversacion_id AND c2.tipo = 'soporte'
      )
      OR EXISTS (
        SELECT 1 FROM ops.ticket_soporte t
        WHERE t.conversacion_id = mensaje.conversacion_id AND t.estado_soporte <> 'resuelto'
      )
    )
  );

-- 8. chat.mensaje_lectura: soporte puede ver y marcar lectura en conversaciones de soporte
CREATE POLICY ml_select_soporte
  ON chat.mensaje_lectura
  FOR SELECT
  USING (
    identity.is_soporte()
    AND EXISTS (
      SELECT 1 FROM chat.conversacion c
      WHERE c.id = mensaje_lectura.conversacion_id AND c.tipo = 'soporte'
    )
  );

CREATE POLICY ml_insert_soporte
  ON chat.mensaje_lectura
  FOR INSERT
  WITH CHECK (
    usuario_id = auth.uid()
    AND identity.is_soporte()
    AND EXISTS (
      SELECT 1 FROM chat.conversacion c
      WHERE c.id = mensaje_lectura.conversacion_id AND c.tipo = 'soporte'
    )
  );
