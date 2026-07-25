-- ============================================================
-- UNICHAT — RLS para tablas sin protección (19 tablas)
-- Fecha:   2026-06-02
-- Orden:   Ejecutar después de 02_phase2.sql, 04_phase4.sql,
--          20260524100000_social_schema_rls_policies.sql,
--          20260525000000_institutional_email_verified.sql
-- ============================================================
-- Habilita Row Level Security en las 19 tablas que quedaron
-- sin políticas después de las fases anteriores.
-- Cada política está documentada con el análisis funcional
-- que la justifica.
-- ============================================================

-- ============================================================
-- 1. chat.subsala
--    Columnas: id, nombre, course_name, topic, capacity,
--              active, created_by, created_at
--    Acceso actual desde frontend:
--      SELECT  → listSubsalas()          (cualquier auth)
--      INSERT  → createSubsala()         (cualquier auth — usa auth.getUser().id)
--      UPDATE  → toggleSubsalaActive()   (cualquier auth — SIN restricción de rol)
--      DELETE  → deleteSubsala()         (cualquier auth — SIN restricción de rol)
--    Políticas:
--      SELECT:   cualquier usuario autenticado (catálogo público de subsalas)
--      INSERT:   usuario autenticado como creador
--      UPDATE:   solo el creador (dueño de la subsala)
--      DELETE:   solo el creador
--    NOTA: toggleSubsalaActive actualmente no verifica ownership.
--          Esta política agrega esa verificación vía RLS.
-- ============================================================
ALTER TABLE chat.subsala ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "subsala_select_auth" ON chat.subsala;
CREATE POLICY "subsala_select_auth" ON chat.subsala
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "subsala_insert_auth" ON chat.subsala;
CREATE POLICY "subsala_insert_auth" ON chat.subsala
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());

DROP POLICY IF EXISTS "subsala_update_owner" ON chat.subsala;
CREATE POLICY "subsala_update_owner" ON chat.subsala
  FOR UPDATE TO authenticated
  USING (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());

DROP POLICY IF EXISTS "subsala_delete_owner" ON chat.subsala;
CREATE POLICY "subsala_delete_owner" ON chat.subsala
  FOR DELETE TO authenticated
  USING (created_by = auth.uid());


-- ============================================================
-- 2. chat.mensaje_reaccion
--    Columnas: mensaje_id, usuario_id, emoji, conversacion_id
--    Acceso actual desde frontend:
--      SELECT  → listReacciones(mensajeIds)         por IDs de mensaje
--      INSERT  → toggleReaccion() (upsert)           self
--      DELETE  → toggleReaccion() (delete-first)     self
--    Realtime: subscribe a INSERT/DELETE filtrado por conversacion_id
--    Políticas:
--      SELECT:   solo miembros de la conversación
--      INSERT:   solo self (usuario_id = auth.uid()) Y miembro de la conv
--      DELETE:   solo self
-- ============================================================
ALTER TABLE chat.mensaje_reaccion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mr_select_member" ON chat.mensaje_reaccion;
CREATE POLICY "mr_select_member" ON chat.mensaje_reaccion
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chat.conversacion_miembro cm
      WHERE cm.conversacion_id = chat.mensaje_reaccion.conversacion_id
        AND cm.usuario_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "mr_insert_self" ON chat.mensaje_reaccion;
CREATE POLICY "mr_insert_self" ON chat.mensaje_reaccion
  FOR INSERT TO authenticated
  WITH CHECK (
    usuario_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM chat.conversacion_miembro cm
      WHERE cm.conversacion_id = chat.mensaje_reaccion.conversacion_id
        AND cm.usuario_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "mr_delete_self" ON chat.mensaje_reaccion;
CREATE POLICY "mr_delete_self" ON chat.mensaje_reaccion
  FOR DELETE TO authenticated
  USING (usuario_id = auth.uid());


-- ============================================================
-- 3. chat.mensaje_lectura
--    Columnas: mensaje_id, usuario_id, conversacion_id
--    Acceso actual desde frontend:
--      SELECT  → listReadBy(mensajeIds)  por IDs de mensaje
--      INSERT  → markMessagesRead()      upsert self
--    Realtime: subscribe a INSERT filtrado por conversacion_id
--    Políticas:
--      SELECT:   solo miembros de la conversación
--      INSERT:   solo self Y miembro de la conversación
-- ============================================================
ALTER TABLE chat.mensaje_lectura ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ml_select_member" ON chat.mensaje_lectura;
CREATE POLICY "ml_select_member" ON chat.mensaje_lectura
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chat.conversacion_miembro cm
      WHERE cm.conversacion_id = chat.mensaje_lectura.conversacion_id
        AND cm.usuario_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "ml_insert_self" ON chat.mensaje_lectura;
CREATE POLICY "ml_insert_self" ON chat.mensaje_lectura
  FOR INSERT TO authenticated
  WITH CHECK (
    usuario_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM chat.conversacion_miembro cm
      WHERE cm.conversacion_id = chat.mensaje_lectura.conversacion_id
        AND cm.usuario_id = auth.uid()
    )
  );


-- ============================================================
-- 4. chat.mensaje_voto
--    Columnas: mensaje_id, usuario_id, opcion_idx
--    ⚠️  NO tiene columna conversacion_id (PERF-6 conocido).
--        La validación de membresía debe hacerse vía JOIN con mensaje.
--    Acceso actual desde frontend:
--      SELECT  → listVotos(mensajeIds)   por IDs de mensaje
--      INSERT  → votarEncuesta()         upsert self
--      UPDATE  → votarEncuesta()         upsert self
--    Realtime: subscribe a * global, filtrado en JS por mensajeIds
--    Políticas:
--      SELECT:   solo si el mensaje pertenece a una conversación
--                donde el usuario es miembro
--      INSERT:   solo self (usuario_id = auth.uid())
--      UPDATE:   solo self
-- ============================================================
ALTER TABLE chat.mensaje_voto ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mv_select_member" ON chat.mensaje_voto;
CREATE POLICY "mv_select_member" ON chat.mensaje_voto
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chat.mensaje m
      JOIN chat.conversacion_miembro cm ON cm.conversacion_id = m.conversacion_id
      WHERE m.id = chat.mensaje_voto.mensaje_id
        AND cm.usuario_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "mv_insert_self" ON chat.mensaje_voto;
CREATE POLICY "mv_insert_self" ON chat.mensaje_voto
  FOR INSERT TO authenticated
  WITH CHECK (usuario_id = auth.uid());

DROP POLICY IF EXISTS "mv_update_self" ON chat.mensaje_voto;
CREATE POLICY "mv_update_self" ON chat.mensaje_voto
  FOR UPDATE TO authenticated
  USING (usuario_id = auth.uid())
  WITH CHECK (usuario_id = auth.uid());


-- ============================================================
-- 5. chat.sticker_pack
--    Columnas: id, usuario_id, nombre, created_at
--    Acceso actual desde frontend:
--      SELECT  → listMyPacks(userId)  filtra por usuario_id = self
--      INSERT  → createPack(userId)   con usuario_id = self
--      DELETE  → deletePack(packId)   por ID del pack
--    Políticas:
--      SELECT:   solo dueño del pack
--      INSERT:   self
--      DELETE:   solo dueño
-- ============================================================
ALTER TABLE chat.sticker_pack ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sp_select_owner" ON chat.sticker_pack;
CREATE POLICY "sp_select_owner" ON chat.sticker_pack
  FOR SELECT TO authenticated
  USING (usuario_id = auth.uid());

DROP POLICY IF EXISTS "sp_insert_self" ON chat.sticker_pack;
CREATE POLICY "sp_insert_self" ON chat.sticker_pack
  FOR INSERT TO authenticated
  WITH CHECK (usuario_id = auth.uid());

DROP POLICY IF EXISTS "sp_delete_owner" ON chat.sticker_pack;
CREATE POLICY "sp_delete_owner" ON chat.sticker_pack
  FOR DELETE TO authenticated
  USING (usuario_id = auth.uid());


-- ============================================================
-- 6. chat.sticker
--    Columnas: id, pack_id, usuario_id, imagen_url, nombre,
--              created_at
--    Acceso actual desde frontend:
--      SELECT  → listMyPacks() → stickers by pack_id
--      INSERT  → uploadSticker(userId, packId) self
--      DELETE  → deleteSticker(stickerId) por ID
--    Políticas:
--      SELECT:   solo si el pack pertenece al usuario
--      INSERT:   self Y el pack le pertenece
--      DELETE:   solo si el pack pertenece al usuario
-- ============================================================
ALTER TABLE chat.sticker ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "st_select_pack_owner" ON chat.sticker;
CREATE POLICY "st_select_pack_owner" ON chat.sticker
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chat.sticker_pack sp
      WHERE sp.id = chat.sticker.pack_id
        AND sp.usuario_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "st_insert_self" ON chat.sticker;
CREATE POLICY "st_insert_self" ON chat.sticker
  FOR INSERT TO authenticated
  WITH CHECK (
    usuario_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM chat.sticker_pack sp
      WHERE sp.id = chat.sticker.pack_id
        AND sp.usuario_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "st_delete_pack_owner" ON chat.sticker;
CREATE POLICY "st_delete_pack_owner" ON chat.sticker
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM chat.sticker_pack sp
      WHERE sp.id = chat.sticker.pack_id
        AND sp.usuario_id = auth.uid()
    )
  );


-- ============================================================
-- 7. chat.canal
--    Columnas: id, espacio_id, nombre, tipo, descripcion,
--              solo_lectura, activo, posicion
--    Acceso actual desde frontend:
--      SELECT  → listCanalesEspacio(), listVozChannels(),
--                admin getVoiceChannels()
--      INSERT  → admin createVoiceChannel() / rpc_crear_canal()
--      UPDATE  → admin updateChannelStatus(),
--                updateVoiceChannel()
--      DELETE  → admin deleteVoiceChannel()
--    Políticas:
--      SELECT:   cualquier usuario autenticado
--                (catálogo de canales visible en la UI)
--      INSERT:   solo administradores
--      UPDATE:   solo administradores
--      DELETE:   solo administradores
-- ============================================================
ALTER TABLE chat.canal ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "canal_select_auth" ON chat.canal;
CREATE POLICY "canal_select_auth" ON chat.canal
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "canal_insert_admin" ON chat.canal;
CREATE POLICY "canal_insert_admin" ON chat.canal
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "canal_update_admin" ON chat.canal;
CREATE POLICY "canal_update_admin" ON chat.canal
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "canal_delete_admin" ON chat.canal;
CREATE POLICY "canal_delete_admin" ON chat.canal
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );


-- ============================================================
-- 8. chat.sala_voz_participante
--    Columnas: canal_id, usuario_id, muted, deafened, joined_at
--    Acceso actual desde frontend:
--      SELECT  → listVozChannels() (count), admin
--                getVoiceChannelUsers()
--      INSERT  → joinVozChannel()            upsert self
--      UPDATE  → updateVozMuted()            upsert self
--      DELETE  → leaveVozChannel()           self
--    Políticas:
--      SELECT:   cualquier usuario autenticado
--                (participantes visibles en UI del canal)
--      INSERT:   self (usuario_id = auth.uid())
--      UPDATE:   self
--      DELETE:   self
-- ============================================================
ALTER TABLE chat.sala_voz_participante ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "svp_select_auth" ON chat.sala_voz_participante;
CREATE POLICY "svp_select_auth" ON chat.sala_voz_participante
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "svp_insert_self" ON chat.sala_voz_participante;
CREATE POLICY "svp_insert_self" ON chat.sala_voz_participante
  FOR INSERT TO authenticated
  WITH CHECK (usuario_id = auth.uid());

DROP POLICY IF EXISTS "svp_update_self" ON chat.sala_voz_participante;
CREATE POLICY "svp_update_self" ON chat.sala_voz_participante
  FOR UPDATE TO authenticated
  USING (usuario_id = auth.uid())
  WITH CHECK (usuario_id = auth.uid());

DROP POLICY IF EXISTS "svp_delete_self" ON chat.sala_voz_participante;
CREATE POLICY "svp_delete_self" ON chat.sala_voz_participante
  FOR DELETE TO authenticated
  USING (usuario_id = auth.uid());


-- ============================================================
-- 9. chat.espacio
--    Columnas: id, nombre, descripcion, icono_texto, color_hex,
--              tipo, curso_id
--    Acceso actual desde frontend:
--      SELECT  → getEspacio(), admin getEspacios()
--      INSERT:  (no usado directamente desde cliente —
--                probablemente RPC o admin)
--      DELETE:  (no usado desde cliente)
--    Políticas:
--      SELECT:   cualquier usuario autenticado
--      INSERT:   solo administradores
--      UPDATE:   solo administradores
--      DELETE:   solo administradores
-- ============================================================
ALTER TABLE chat.espacio ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "espacio_select_auth" ON chat.espacio;
CREATE POLICY "espacio_select_auth" ON chat.espacio
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "espacio_insert_admin" ON chat.espacio;
CREATE POLICY "espacio_insert_admin" ON chat.espacio
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "espacio_update_admin" ON chat.espacio;
CREATE POLICY "espacio_update_admin" ON chat.espacio
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "espacio_delete_admin" ON chat.espacio;
CREATE POLICY "espacio_delete_admin" ON chat.espacio
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );


-- ============================================================
-- 10. ops.anuncio_institucional
--     Columnas: id, titulo, contenido, audiencia, prioridad,
--               fecha_inicio, fecha_fin, activo, creado_por,
--               imagen_url, created_at, updated_at
--     Acceso actual desde frontend:
--       SELECT  → listAnuncios() (filtrado activo=true)
--                 admin getAnuncios() (todos)
--       INSERT  → admin createAnuncio()
--       UPDATE  → admin updateAnuncio(), toggleAnuncio()
--       DELETE  → admin deleteAnuncio()
--     Políticas:
--       SELECT:   cualquier auth (los anuncios son institucionales)
--       INSERT:   solo administradores
--       UPDATE:   solo administradores
--       DELETE:   solo administradores
-- ============================================================
ALTER TABLE ops.anuncio_institucional ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ai_select_auth" ON ops.anuncio_institucional;
CREATE POLICY "ai_select_auth" ON ops.anuncio_institucional
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "ai_insert_admin" ON ops.anuncio_institucional;
CREATE POLICY "ai_insert_admin" ON ops.anuncio_institucional
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "ai_update_admin" ON ops.anuncio_institucional;
CREATE POLICY "ai_update_admin" ON ops.anuncio_institucional
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "ai_delete_admin" ON ops.anuncio_institucional;
CREATE POLICY "ai_delete_admin" ON ops.anuncio_institucional
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );


-- ============================================================
-- 11. ops.ticket_soporte
--     Columnas: id, usuario_id, asunto, descripcion, categoria,
--               prioridad, estado, respuesta_admin, asignado_a,
--               tipo_solicitud, nivel, ticket_padre_id,
--               accion_ejecutada, created_at, updated_at,
--               resuelto_at
--     Acceso actual desde frontend:
--       SELECT  → getMisTickets(usuarioId)         self
--                 getMisTicketsSoporte(usuarioId)   self
--                 getTickets()                      admin (todos)
--                 getSolicitudesUni()               admin uni
--                 getSolicitudesSuper()             admin super
--       INSERT  → crearTicketSolicitud()            self
--                 crearTicketSoporte()              self
--                 aprobarSolicitudUni()             admin (crea escalado)
--       UPDATE  → marcarTicketLeido()               admin
--                 aprobarSolicitudUni()             admin
--                 rechazarSolicitudUni()            admin
--                 aprobarSolicitudSuper()           admin
--                 rechazarSolicitudSuper()          admin
--                 updateTicketEstado()              admin
--                 updateTicketRespuesta()           admin
--     Políticas:
--       SELECT:   self (usuario_id = auth.uid())
--                 O administrador (todos)
--       INSERT:   self (usuario_id = auth.uid())
--       UPDATE:   administrador
--       DELETE:   [no usado desde frontend]
-- ============================================================
ALTER TABLE ops.ticket_soporte ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ts_select_own" ON ops.ticket_soporte;
CREATE POLICY "ts_select_own" ON ops.ticket_soporte
  FOR SELECT TO authenticated
  USING (usuario_id = auth.uid());

DROP POLICY IF EXISTS "ts_select_admin" ON ops.ticket_soporte;
CREATE POLICY "ts_select_admin" ON ops.ticket_soporte
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "ts_insert_self" ON ops.ticket_soporte;
CREATE POLICY "ts_insert_self" ON ops.ticket_soporte
  FOR INSERT TO authenticated
  WITH CHECK (usuario_id = auth.uid());

DROP POLICY IF EXISTS "ts_update_admin" ON ops.ticket_soporte;
CREATE POLICY "ts_update_admin" ON ops.ticket_soporte
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );


-- ============================================================
-- 12. security.solicitud_eliminacion
--     Columnas: usuario_id, estado, solicitado_at, aprobado_at,
--               motivo, aprobado_por
--     Acceso actual desde frontend:
--       SELECT  → getSolicitudes()              admin
--                 getLatestDeletionRequests()    admin dashboard
--                 getDashboardAlerts()           admin
--       INSERT  → [no usado directamente en frontend —
--                  posiblemente vía RPC o trigger]
--       UPDATE  → approveSolicitud()            admin
--                 rejectSolicitud()             admin
--     Políticas:
--       SELECT:   self (usuario_id = auth.uid())
--                 O administrador (todos)
--       INSERT:   self (si el usuario las crea)
--       UPDATE:   solo administradores
-- ============================================================
ALTER TABLE security.solicitud_eliminacion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "se_select_own" ON security.solicitud_eliminacion;
CREATE POLICY "se_select_own" ON security.solicitud_eliminacion
  FOR SELECT TO authenticated
  USING (usuario_id = auth.uid());

DROP POLICY IF EXISTS "se_select_admin" ON security.solicitud_eliminacion;
CREATE POLICY "se_select_admin" ON security.solicitud_eliminacion
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "se_insert_self" ON security.solicitud_eliminacion;
CREATE POLICY "se_insert_self" ON security.solicitud_eliminacion
  FOR INSERT TO authenticated
  WITH CHECK (usuario_id = auth.uid());

DROP POLICY IF EXISTS "se_update_admin" ON security.solicitud_eliminacion;
CREATE POLICY "se_update_admin" ON security.solicitud_eliminacion
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );


-- ============================================================
-- 13. security.auditoria
--     Columnas: id, created_at, actor_id, accion, entidad,
--               entidad_id, detalle_json
--     Acceso actual desde frontend:
--       SELECT  → getAuditEvents()   admin
--                 getAuditStats()    admin
--     Políticas:
--       SELECT:   solo administradores
--       INSERT:   [no usado desde frontend — los triggers lo hacen]
--       UPDATE:   [no usado desde frontend]
--       DELETE:   [no usado desde frontend]
-- ============================================================
ALTER TABLE security.auditoria ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_select_admin" ON security.auditoria;
CREATE POLICY "audit_select_admin" ON security.auditoria
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );


-- ============================================================
-- 14. identity.notificacion
--     Columnas: id, usuario_id, tipo, titulo, cuerpo, leida,
--               entidad_tipo, entidad_id, created_at
--     Acceso actual desde frontend:
--       SELECT  → listNotifications()        (filtrado en JS por
--                                             auth.uid() vía RLS en BD)
--       INSERT  → sendRequest() en contacts  (crea notif para otro)
--       UPDATE  → markAsRead(), markAllAsRead()  self
--     Realtime: subscribe a INSERT filtrado por usuario_id
--     Políticas:
--       SELECT:   solo destinatario (usuario_id = auth.uid())
--       INSERT:   cualquier auth (el frontend crea notificaciones
--                 para otros usuarios al enviar solicitudes)
--       UPDATE:   solo destinatario (marcar como leída)
-- ============================================================
ALTER TABLE identity.notificacion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notif_select_own" ON identity.notificacion;
CREATE POLICY "notif_select_own" ON identity.notificacion
  FOR SELECT TO authenticated
  USING (usuario_id = auth.uid());

DROP POLICY IF EXISTS "notif_insert_auth" ON identity.notificacion;
CREATE POLICY "notif_insert_auth" ON identity.notificacion
  FOR INSERT TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "notif_update_own" ON identity.notificacion;
CREATE POLICY "notif_update_own" ON identity.notificacion
  FOR UPDATE TO authenticated
  USING (usuario_id = auth.uid())
  WITH CHECK (usuario_id = auth.uid());


-- ============================================================
-- 15. academic.grupo_miembro
--     Columnas: grupo_id, usuario_id, rol_en_grupo
--     Acceso actual desde frontend:
--       SELECT  → listCourses() (miembros del usuario),
--                 admin getGrupoMembers(), getAvailableUsers()
--       INSERT  → ensureGroupConversations() (se auto-agrega),
--                 admin addGrupoMember()
--       DELETE  → admin removeGrupoMember()
--     Políticas:
--       SELECT:   self (ve sus propios grupos)
--                 O administrador (todos)
--       INSERT:   self (unirse a grupo — usado en ensureGroupConversations)
--                 O administrador
--       DELETE:   self (salir de grupo) O administrador
-- ============================================================
ALTER TABLE academic.grupo_miembro ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "gm_select_own" ON academic.grupo_miembro;
CREATE POLICY "gm_select_own" ON academic.grupo_miembro
  FOR SELECT TO authenticated
  USING (usuario_id = auth.uid());

DROP POLICY IF EXISTS "gm_select_admin" ON academic.grupo_miembro;
CREATE POLICY "gm_select_admin" ON academic.grupo_miembro
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "gm_insert_self_or_admin" ON academic.grupo_miembro;
CREATE POLICY "gm_insert_self_or_admin" ON academic.grupo_miembro
  FOR INSERT TO authenticated
  WITH CHECK (
    usuario_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "gm_delete_self_or_admin" ON academic.grupo_miembro;
CREATE POLICY "gm_delete_self_or_admin" ON academic.grupo_miembro
  FOR DELETE TO authenticated
  USING (
    usuario_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );


-- ============================================================
-- 16. academic.documento
--     Columnas: id, grupo_id, curso_id, subido_por, nombre,
--               storage_path, mime_type, size_bytes, created_at
--     Acceso actual desde frontend:
--       SELECT  → listDocuments(grupoIds), globalSearch()
--       INSERT  → uploadDocument(file, grupoId, cursoId, userId)
--       DELETE  → deleteDocument(id, storagePath)
--     Políticas:
--       SELECT:   solo miembros del grupo asociado
--       INSERT:   self (subido_por = auth.uid()) Y miembro del grupo
--       DELETE:   self (uploader) O administrador
-- ============================================================
ALTER TABLE academic.documento ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "doc_select_group_member" ON academic.documento;
CREATE POLICY "doc_select_group_member" ON academic.documento
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM academic.grupo_miembro gm
      WHERE gm.grupo_id = academic.documento.grupo_id
        AND gm.usuario_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "doc_insert_member" ON academic.documento;
CREATE POLICY "doc_insert_member" ON academic.documento
  FOR INSERT TO authenticated
  WITH CHECK (
    subido_por = auth.uid()
    AND EXISTS (
      SELECT 1 FROM academic.grupo_miembro gm
      WHERE gm.grupo_id = academic.documento.grupo_id
        AND gm.usuario_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "doc_delete_uploader_or_admin" ON academic.documento;
CREATE POLICY "doc_delete_uploader_or_admin" ON academic.documento
  FOR DELETE TO authenticated
  USING (
    subido_por = auth.uid()
    OR EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );
