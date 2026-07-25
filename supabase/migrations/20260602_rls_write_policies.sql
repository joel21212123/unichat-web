-- ============================================================
-- UNICHAT — Políticas de escritura para tablas con RLS parcial
-- Fecha:   2026-06-02
-- Orden:   Ejecutar después de 02_phase2.sql
--          y 20260602_rls_remaining_tables.sql
-- ============================================================
-- Complementa las políticas SELECT existentes en tablas que ya
-- tienen RLS habilitado pero carecen de políticas INSERT/UPDATE/
-- DELETE completas.
-- ============================================================

-- ============================================================
-- 1. identity.usuario_base
--    Políticas existentes:
--      "ub_select_self_or_member" — SELECT propio o miembros conversación
--    Políticas NUEVAS:
--      UPDATE → solo self (cambiar propio nombre)
--      UPDATE → administradores (cambiar rol, estado)
--    NOTA: No se agrega INSERT (manejado por trigger fn_sync_auth_user)
--          No se agrega DELETE (manejado por RPC eliminar_usuario_definitivo)
-- ============================================================

DROP POLICY IF EXISTS "ub_update_self" ON identity.usuario_base;
CREATE POLICY "ub_update_self" ON identity.usuario_base
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "ub_update_admin" ON identity.usuario_base;
CREATE POLICY "ub_update_admin" ON identity.usuario_base
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );


-- ============================================================
-- 2. identity.perfil_usuario
--    Políticas existentes:
--      "perfil_select_visible"      — SELECT self o miembros conv
--      "perfil_update_self"         — UPDATE solo self
--      "admin_can_read_all_profiles" — SELECT para admins
--    Políticas NUEVAS:
--      INSERT → self (creación inicial de perfil)
--               NOTA: el trigger fn_sync_auth_user ya inserta.
--               Esta política cubre upserts manuales.
-- ============================================================

DROP POLICY IF EXISTS "perfil_insert_self" ON identity.perfil_usuario;
CREATE POLICY "perfil_insert_self" ON identity.perfil_usuario
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- política existente "perfil_update_self" ya cubre UPDATE self.
-- Se agrega UPDATE para admin:

DROP POLICY IF EXISTS "perfil_update_admin" ON identity.perfil_usuario;
CREATE POLICY "perfil_update_admin" ON identity.perfil_usuario
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p2
      WHERE p2.user_id = auth.uid()
        AND p2.nivel_admin IS NOT NULL
    )
  );


-- ============================================================
-- 3. chat.conversacion
--    Políticas existentes:
--      "conv_select_member" — SELECT solo miembros de la conv
--    Políticas NUEVAS:
--      INSERT → usuario autenticado como creador
--               (creado_por debe coincidir con auth.uid())
--      UPDATE → solo administradores
--      DELETE → solo administradores
-- ============================================================

DROP POLICY IF EXISTS "conv_insert_auth" ON chat.conversacion;
CREATE POLICY "conv_insert_auth" ON chat.conversacion
  FOR INSERT TO authenticated
  WITH CHECK (
    creado_por IS NULL OR creado_por = auth.uid()
  );

DROP POLICY IF EXISTS "conv_update_admin" ON chat.conversacion;
CREATE POLICY "conv_update_admin" ON chat.conversacion
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "conv_delete_admin" ON chat.conversacion;
CREATE POLICY "conv_delete_admin" ON chat.conversacion
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );


-- ============================================================
-- 4. chat.conversacion_miembro
--    Políticas existentes:
--      "cm_select_self_rooms" — SELECT self rooms o shared rooms
--    Políticas NUEVAS:
--      INSERT → self (unirse a conversación)
--               El código usa ensureGroupConversations y joinChannel
--      DELETE → self (salir de conversación)
--               El código usa kickMember, leaveChannel, deleteChannel
-- ============================================================

DROP POLICY IF EXISTS "cm_insert_self" ON chat.conversacion_miembro;
CREATE POLICY "cm_insert_self" ON chat.conversacion_miembro
  FOR INSERT TO authenticated
  WITH CHECK (usuario_id = auth.uid());

DROP POLICY IF EXISTS "cm_delete_self" ON chat.conversacion_miembro;
CREATE POLICY "cm_delete_self" ON chat.conversacion_miembro
  FOR DELETE TO authenticated
  USING (usuario_id = auth.uid());


-- ============================================================
-- 5. chat.mensaje
--    Políticas existentes:
--      "msg_select_member" — SELECT solo miembros de la conversación
--      "msg_insert_member" — INSERT self como remitente y miembro
--    Políticas NUEVAS:
--      UPDATE → self (remitente_id = auth.uid())
--               NOTA: actualmente no se usa desde frontend, pero
--               se agrega como protección futura.
--      DELETE → [NO se agrega] — el frontend no borra mensajes.
--               Si se requiere soft-delete, usar eliminado_at vía UPDATE.
-- ============================================================

DROP POLICY IF EXISTS "msg_update_self" ON chat.mensaje;
CREATE POLICY "msg_update_self" ON chat.mensaje
  FOR UPDATE TO authenticated
  USING (remitente_id = auth.uid())
  WITH CHECK (remitente_id = auth.uid());


-- ============================================================
-- 6. academic.carrera
--    Políticas existentes:
--      "carrera_read" — SELECT para todos (USING true)
--    Políticas NUEVAS:
--      INSERT → solo administradores
--      UPDATE → solo administradores
--      DELETE → solo administradores
-- ============================================================

DROP POLICY IF EXISTS "carrera_insert_admin" ON academic.carrera;
CREATE POLICY "carrera_insert_admin" ON academic.carrera
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "carrera_update_admin" ON academic.carrera;
CREATE POLICY "carrera_update_admin" ON academic.carrera
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "carrera_delete_admin" ON academic.carrera;
CREATE POLICY "carrera_delete_admin" ON academic.carrera
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );


-- ============================================================
-- 7. academic.ciclo
--    Políticas existentes:
--      "ciclo_read" — SELECT para todos (USING true)
--    Políticas NUEVAS:
--      INSERT → solo administradores
--      UPDATE → solo administradores
--      DELETE → solo administradores
-- ============================================================

DROP POLICY IF EXISTS "ciclo_insert_admin" ON academic.ciclo;
CREATE POLICY "ciclo_insert_admin" ON academic.ciclo
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "ciclo_update_admin" ON academic.ciclo;
CREATE POLICY "ciclo_update_admin" ON academic.ciclo
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "ciclo_delete_admin" ON academic.ciclo;
CREATE POLICY "ciclo_delete_admin" ON academic.ciclo
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );


-- ============================================================
-- 8. academic.curso
--    Políticas existentes:
--      "curso_read" — SELECT para todos (USING true)
--    Políticas NUEVAS:
--      INSERT → solo administradores
--      UPDATE → solo administradores
--      DELETE → solo administradores
-- ============================================================

DROP POLICY IF EXISTS "curso_insert_admin" ON academic.curso;
CREATE POLICY "curso_insert_admin" ON academic.curso
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "curso_update_admin" ON academic.curso;
CREATE POLICY "curso_update_admin" ON academic.curso
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "curso_delete_admin" ON academic.curso;
CREATE POLICY "curso_delete_admin" ON academic.curso
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );


-- ============================================================
-- 9. academic.grupo_academico
--    Políticas existentes:
--      "grupo_read" — SELECT para todos (USING true)
--    Políticas NUEVAS:
--      INSERT → solo administradores
--      UPDATE → solo administradores
--      DELETE → solo administradores
-- ============================================================

DROP POLICY IF EXISTS "grupo_insert_admin" ON academic.grupo_academico;
CREATE POLICY "grupo_insert_admin" ON academic.grupo_academico
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "grupo_update_admin" ON academic.grupo_academico;
CREATE POLICY "grupo_update_admin" ON academic.grupo_academico
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "grupo_delete_admin" ON academic.grupo_academico;
CREATE POLICY "grupo_delete_admin" ON academic.grupo_academico
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );
