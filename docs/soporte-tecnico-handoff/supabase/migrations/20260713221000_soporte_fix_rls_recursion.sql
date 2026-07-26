-- FIX: la política cm_select_soporte (chat.conversacion_miembro) consultaba
-- directamente chat.conversacion, cuya política conv_select_member a su vez
-- consulta chat.conversacion_miembro → ciclo → "infinite recursion detected
-- in policy for relation conversacion_miembro". Esto rompía CUALQUIER lectura
-- de identity.usuario_base para todos los usuarios (su política ub_select_self_or_member
-- también hace JOIN con conversacion_miembro).
--
-- Fix: función SECURITY DEFINER que lee chat.conversacion sin pasar por RLS
-- (mismo patrón que identity.is_soporte()), y todas las políticas nuevas que
-- antes hacían EXISTS directo a chat.conversacion pasan a usar esta función.

CREATE OR REPLACE FUNCTION chat.is_conversacion_soporte(p_conversacion_id uuid)
RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path TO 'chat', 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM chat.conversacion WHERE id = p_conversacion_id AND tipo = 'soporte'
  );
$$;

-- chat.conversacion_miembro
DROP POLICY IF EXISTS cm_select_soporte ON chat.conversacion_miembro;
CREATE POLICY cm_select_soporte
  ON chat.conversacion_miembro
  FOR SELECT
  USING (identity.is_soporte() AND chat.is_conversacion_soporte(conversacion_miembro.conversacion_id));

-- chat.mensaje (SELECT)
DROP POLICY IF EXISTS msg_select_soporte ON chat.mensaje;
CREATE POLICY msg_select_soporte
  ON chat.mensaje
  FOR SELECT
  USING (identity.is_soporte() AND chat.is_conversacion_soporte(mensaje.conversacion_id));

-- chat.mensaje (INSERT del usuario final) — reconstruir sin el EXISTS directo a conversacion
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
      NOT chat.is_conversacion_soporte(mensaje.conversacion_id)
      OR EXISTS (
        SELECT 1 FROM ops.ticket_soporte t
        WHERE t.conversacion_id = mensaje.conversacion_id AND t.estado_soporte <> 'resuelto'
      )
    )
  );

-- chat.mensaje_lectura
DROP POLICY IF EXISTS ml_select_soporte ON chat.mensaje_lectura;
CREATE POLICY ml_select_soporte
  ON chat.mensaje_lectura
  FOR SELECT
  USING (identity.is_soporte() AND chat.is_conversacion_soporte(mensaje_lectura.conversacion_id));

DROP POLICY IF EXISTS ml_insert_soporte ON chat.mensaje_lectura;
CREATE POLICY ml_insert_soporte
  ON chat.mensaje_lectura
  FOR INSERT
  WITH CHECK (usuario_id = auth.uid() AND identity.is_soporte() AND chat.is_conversacion_soporte(mensaje_lectura.conversacion_id));

-- storage.objects (por consistencia, aunque no estaba en el ciclo)
DROP POLICY IF EXISTS chat_media_select_soporte ON storage.objects;
CREATE POLICY chat_media_select_soporte
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'chat-media'
    AND identity.is_soporte()
    AND chat.is_conversacion_soporte(((storage.foldername(objects.name))[1])::uuid)
  );
