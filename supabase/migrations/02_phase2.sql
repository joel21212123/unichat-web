-- ============================================================
-- UNICHAT — FASE 2 — Auth bridge + RLS + Realtime
-- Aplicar en Supabase Studio → SQL Editor (orden completo).
-- Pre-requisito: 01 (unichat_supabase_clean.sql) ya ejecutado.
-- ============================================================
-- IMPORTANT (UI manual):
--   1) Project Settings → API → Exposed schemas:
--      añadir   chat, academic, identity, social
--   2) Authentication → Providers → Email
--      activar "Confirm email" para forzar verificación.
-- ============================================================

-- ============================================================
-- 1. Bridge auth.users → identity.usuario_base
--    Cuando Supabase Auth crea un usuario, se replica la fila
--    en identity.usuario_base con el id (UUID) compartido.
--    Estado inicial: 'Pendiente' hasta confirmar email.
-- ============================================================

CREATE OR REPLACE FUNCTION identity.fn_sync_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, identity
AS $$
BEGIN
  -- INSERT inicial: copiar a usuario_base
  IF TG_OP = 'INSERT' THEN
    INSERT INTO identity.usuario_base (id, institutional_email, nombre, rol, estado, created_at)
    VALUES (
      NEW.id,
      NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'nombre', NEW.email),
      'Alumno',
      CASE WHEN NEW.email_confirmed_at IS NULL THEN 'Pendiente' ELSE 'Activo' END,
      NEW.created_at
    )
    ON CONFLICT (id) DO NOTHING;

    -- Perfil base con handle = username (si vino) o slug del email
    INSERT INTO identity.perfil_usuario (user_id, handle)
    VALUES (
      NEW.id,
      COALESCE(
        NEW.raw_user_meta_data->>'username',
        regexp_replace(split_part(NEW.email, '@', 1), '[^a-z0-9_.]', '', 'g')
      )
    )
    ON CONFLICT (user_id) DO NOTHING;

    RETURN NEW;
  END IF;

  -- UPDATE: si el usuario confirma el correo, activar la cuenta
  IF TG_OP = 'UPDATE' THEN
    IF OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL THEN
      UPDATE identity.usuario_base
      SET estado = 'Activo', email_verified_at = NEW.email_confirmed_at
      WHERE id = NEW.id AND estado = 'Pendiente';
    END IF;

    IF NEW.email IS DISTINCT FROM OLD.email THEN
      UPDATE identity.usuario_base
      SET institutional_email = NEW.email
      WHERE id = NEW.id;
    END IF;

    RETURN NEW;
  END IF;

  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_sync_auth_user_ins ON auth.users;
CREATE TRIGGER trg_sync_auth_user_ins
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION identity.fn_sync_auth_user();

DROP TRIGGER IF EXISTS trg_sync_auth_user_upd ON auth.users;
CREATE TRIGGER trg_sync_auth_user_upd
AFTER UPDATE ON auth.users
FOR EACH ROW EXECUTE FUNCTION identity.fn_sync_auth_user();

-- Backfill: si ya hay usuarios en auth.users sin contraparte
INSERT INTO identity.usuario_base (id, institutional_email, nombre, rol, estado, created_at)
SELECT u.id, u.email,
       COALESCE(u.raw_user_meta_data->>'nombre', u.email),
       'Alumno',
       CASE WHEN u.email_confirmed_at IS NULL THEN 'Pendiente' ELSE 'Activo' END,
       u.created_at
FROM auth.users u
LEFT JOIN identity.usuario_base ub ON ub.id = u.id
WHERE ub.id IS NULL;

INSERT INTO identity.perfil_usuario (user_id, handle)
SELECT u.id, regexp_replace(split_part(u.email, '@', 1), '[^a-z0-9_.]', '', 'g')
FROM auth.users u
LEFT JOIN identity.perfil_usuario p ON p.user_id = u.id
WHERE p.user_id IS NULL;

-- ============================================================
-- 2. RLS — habilitar y crear políticas mínimas
-- ============================================================

ALTER TABLE identity.usuario_base       ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity.perfil_usuario     ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat.conversacion           ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat.conversacion_miembro   ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat.mensaje                ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic.carrera            ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic.ciclo              ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic.curso              ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic.grupo_academico    ENABLE ROW LEVEL SECURITY;

-- ----- usuario_base -----
DROP POLICY IF EXISTS "ub_select_self_or_member" ON identity.usuario_base;
CREATE POLICY "ub_select_self_or_member" ON identity.usuario_base
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM chat.conversacion_miembro me
      JOIN chat.conversacion_miembro them ON them.conversacion_id = me.conversacion_id
      WHERE me.usuario_id = auth.uid() AND them.usuario_id = identity.usuario_base.id
    )
  );

-- ----- perfil_usuario -----
DROP POLICY IF EXISTS "perfil_select_visible" ON identity.perfil_usuario;
CREATE POLICY "perfil_select_visible" ON identity.perfil_usuario
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM chat.conversacion_miembro me
      JOIN chat.conversacion_miembro them ON them.conversacion_id = me.conversacion_id
      WHERE me.usuario_id = auth.uid() AND them.usuario_id = identity.perfil_usuario.user_id
    )
  );

DROP POLICY IF EXISTS "perfil_update_self" ON identity.perfil_usuario;
CREATE POLICY "perfil_update_self" ON identity.perfil_usuario
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ----- chat.conversacion_miembro -----
DROP POLICY IF EXISTS "cm_select_self_rooms" ON chat.conversacion_miembro;
CREATE POLICY "cm_select_self_rooms" ON chat.conversacion_miembro
  FOR SELECT TO authenticated
  USING (
    usuario_id = auth.uid()
    OR conversacion_id IN (
      SELECT conversacion_id FROM chat.conversacion_miembro WHERE usuario_id = auth.uid()
    )
  );

-- ----- chat.conversacion -----
DROP POLICY IF EXISTS "conv_select_member" ON chat.conversacion;
CREATE POLICY "conv_select_member" ON chat.conversacion
  FOR SELECT TO authenticated
  USING (
    id IN (SELECT conversacion_id FROM chat.conversacion_miembro WHERE usuario_id = auth.uid())
  );

-- ----- chat.mensaje -----
DROP POLICY IF EXISTS "msg_select_member" ON chat.mensaje;
CREATE POLICY "msg_select_member" ON chat.mensaje
  FOR SELECT TO authenticated
  USING (
    conversacion_id IN (SELECT conversacion_id FROM chat.conversacion_miembro WHERE usuario_id = auth.uid())
  );

DROP POLICY IF EXISTS "msg_insert_member" ON chat.mensaje;
CREATE POLICY "msg_insert_member" ON chat.mensaje
  FOR INSERT TO authenticated
  WITH CHECK (
    remitente_id = auth.uid()
    AND conversacion_id IN (SELECT conversacion_id FROM chat.conversacion_miembro WHERE usuario_id = auth.uid())
  );

-- ----- academic.* — lectura para todos los autenticados -----
DROP POLICY IF EXISTS "carrera_read"  ON academic.carrera;
CREATE POLICY "carrera_read"  ON academic.carrera  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "ciclo_read"    ON academic.ciclo;
CREATE POLICY "ciclo_read"    ON academic.ciclo    FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "curso_read"    ON academic.curso;
CREATE POLICY "curso_read"    ON academic.curso    FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "grupo_read"    ON academic.grupo_academico;
CREATE POLICY "grupo_read"    ON academic.grupo_academico FOR SELECT TO authenticated USING (true);

-- ============================================================
-- 3. Realtime — publicar tablas que necesitan stream live
-- ============================================================

ALTER PUBLICATION supabase_realtime ADD TABLE chat.mensaje;
ALTER PUBLICATION supabase_realtime ADD TABLE chat.conversacion;
ALTER PUBLICATION supabase_realtime ADD TABLE chat.conversacion_miembro;

-- ============================================================
-- 4. Vista de conveniencia — conversaciones del usuario actual
--    expone título + último mensaje + unread aproximado.
-- ============================================================

CREATE OR REPLACE VIEW chat.v_mis_conversaciones
WITH (security_invoker = true) AS
SELECT
  c.id,
  c.titulo,
  c.tipo,
  c.curso_id,
  c.grupo_id,
  c.created_at,
  (
    SELECT m.created_at FROM chat.mensaje m
    WHERE m.conversacion_id = c.id
    ORDER BY m.created_at DESC LIMIT 1
  ) AS last_message_at,
  (
    SELECT m.metadata_json->>'text' FROM chat.mensaje m
    WHERE m.conversacion_id = c.id
    ORDER BY m.created_at DESC LIMIT 1
  ) AS last_message_text
FROM chat.conversacion c
WHERE c.id IN (
  SELECT conversacion_id FROM chat.conversacion_miembro WHERE usuario_id = auth.uid()
);

GRANT SELECT ON chat.v_mis_conversaciones TO authenticated;
