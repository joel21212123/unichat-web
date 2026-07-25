-- ================================================================
-- UNICHAT — RLS social schema (7 tablas sin proteger)
-- Columnas verificadas contra producción via Supabase MCP.
--
-- Las RPCs rpc_get_estados / rpc_get_silenciados / rpc_get_contactos
-- son SECURITY DEFINER y bypassean RLS: el app NO se rompe.
-- ================================================================

-- ----------------------------------------------------------------
-- 1. social.estado_usuario  (PK: user_id)
--    Presencia ajena se lee vía rpc_get_estados (SECURITY DEFINER).
-- ----------------------------------------------------------------
ALTER TABLE social.estado_usuario ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "eu_select_self" ON social.estado_usuario;
DROP POLICY IF EXISTS "eu_insert_self" ON social.estado_usuario;
DROP POLICY IF EXISTS "eu_update_self" ON social.estado_usuario;

CREATE POLICY "eu_select_self" ON social.estado_usuario
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "eu_insert_self" ON social.estado_usuario
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "eu_update_self" ON social.estado_usuario
  FOR UPDATE TO authenticated
  USING  (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ----------------------------------------------------------------
-- 2. social.silencio_usuario  (sin PK)
--    Columnas: user_id, target_user_id, target_conv_id, hasta
--    Solo el silenciador ve y gestiona sus propias filas.
--    Lista de silencios ajena: no exponer (es información privada).
-- ----------------------------------------------------------------
ALTER TABLE social.silencio_usuario ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "su_select_own" ON social.silencio_usuario;
DROP POLICY IF EXISTS "su_insert_own" ON social.silencio_usuario;
DROP POLICY IF EXISTS "su_delete_own" ON social.silencio_usuario;

CREATE POLICY "su_select_own" ON social.silencio_usuario
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "su_insert_own" ON social.silencio_usuario
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "su_delete_own" ON social.silencio_usuario
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ----------------------------------------------------------------
-- 3. social.bloqueo_usuario  (PK: blocker_id + blocked_id)
--    Columnas: blocker_id, blocked_id, motivo
--    Bloqueador: full control. Bloqueado: puede leer para saber que fue bloqueado.
-- ----------------------------------------------------------------
ALTER TABLE social.bloqueo_usuario ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bu_select_involved" ON social.bloqueo_usuario;
DROP POLICY IF EXISTS "bu_insert_blocker"  ON social.bloqueo_usuario;
DROP POLICY IF EXISTS "bu_delete_blocker"  ON social.bloqueo_usuario;

CREATE POLICY "bu_select_involved" ON social.bloqueo_usuario
  FOR SELECT TO authenticated
  USING (blocker_id = auth.uid() OR blocked_id = auth.uid());

CREATE POLICY "bu_insert_blocker" ON social.bloqueo_usuario
  FOR INSERT TO authenticated
  WITH CHECK (blocker_id = auth.uid());

CREATE POLICY "bu_delete_blocker" ON social.bloqueo_usuario
  FOR DELETE TO authenticated
  USING (blocker_id = auth.uid());

-- ----------------------------------------------------------------
-- 4. social.contacto  (PK: solicitante_id + receptor_id)
--    Columnas: solicitante_id, receptor_id, estado
--    Ambas partes leen; solo solicitante inserta; ambos pueden update/delete.
-- ----------------------------------------------------------------
ALTER TABLE social.contacto ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ct_select_involved"    ON social.contacto;
DROP POLICY IF EXISTS "ct_insert_solicitante" ON social.contacto;
DROP POLICY IF EXISTS "ct_update_involved"    ON social.contacto;
DROP POLICY IF EXISTS "ct_delete_involved"    ON social.contacto;

CREATE POLICY "ct_select_involved" ON social.contacto
  FOR SELECT TO authenticated
  USING (solicitante_id = auth.uid() OR receptor_id = auth.uid());

CREATE POLICY "ct_insert_solicitante" ON social.contacto
  FOR INSERT TO authenticated
  WITH CHECK (solicitante_id = auth.uid());

CREATE POLICY "ct_update_involved" ON social.contacto
  FOR UPDATE TO authenticated
  USING  (solicitante_id = auth.uid() OR receptor_id = auth.uid())
  WITH CHECK (solicitante_id = auth.uid() OR receptor_id = auth.uid());

CREATE POLICY "ct_delete_involved" ON social.contacto
  FOR DELETE TO authenticated
  USING (solicitante_id = auth.uid() OR receptor_id = auth.uid());

-- ----------------------------------------------------------------
-- 5. social.tema_catalogo  (PK: id)
--    Columnas: id, nombre, descripcion, base, palette, is_public
--    Catálogo de temas: solo temas públicos visibles a usuarios.
--    Escritura reservada al service_role (administrador del catálogo).
-- ----------------------------------------------------------------
ALTER TABLE social.tema_catalogo ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tc_read_public" ON social.tema_catalogo;

CREATE POLICY "tc_read_public" ON social.tema_catalogo
  FOR SELECT TO authenticated
  USING (is_public = true);

-- Sin INSERT / UPDATE / DELETE: solo service_role puede administrar temas.

-- ----------------------------------------------------------------
-- 6. social.usuario_tema  (PK: user_id + tema_id)
--    Columnas: user_id, tema_id, aplicado_en
--    Cada usuario gestiona sus propias asignaciones de tema.
-- ----------------------------------------------------------------
ALTER TABLE social.usuario_tema ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ut_select_self" ON social.usuario_tema;
DROP POLICY IF EXISTS "ut_insert_self" ON social.usuario_tema;
DROP POLICY IF EXISTS "ut_update_self" ON social.usuario_tema;
DROP POLICY IF EXISTS "ut_delete_self" ON social.usuario_tema;

CREATE POLICY "ut_select_self" ON social.usuario_tema
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "ut_insert_self" ON social.usuario_tema
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "ut_update_self" ON social.usuario_tema
  FOR UPDATE TO authenticated
  USING  (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "ut_delete_self" ON social.usuario_tema
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ----------------------------------------------------------------
-- 7. social.user_media  (PK: id, FK: user_id)
--    Columnas: id, user_id, tipo, file_name, mime_type, size_bytes,
--              storage_url, sha256, scan_status, scan_score
--    NO se da UPDATE a usuarios: scan_status/scan_score los actualiza
--    exclusivamente el service_role (pipeline de moderación).
-- ----------------------------------------------------------------
ALTER TABLE social.user_media ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "um_select_self" ON social.user_media;
DROP POLICY IF EXISTS "um_insert_self" ON social.user_media;
DROP POLICY IF EXISTS "um_delete_self" ON social.user_media;

CREATE POLICY "um_select_self" ON social.user_media
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "um_insert_self" ON social.user_media
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "um_delete_self" ON social.user_media
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());
