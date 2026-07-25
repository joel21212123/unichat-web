-- ============================================================
-- UNICHAT — FASE 4 — Entornos administrativos + credenciales seed
-- Aplicar después de 02_phase2.sql
-- ============================================================
--
-- SEGURIDAD: Esta migración NO contiene contraseñas reales.
-- Las credenciales admin deben configurarse como secrets de Supabase
-- ANTES de ejecutar esta migración:
--
--   supabase secrets set ADMIN_UNI_PWD="<contraseña-segura>"
--   supabase secrets set ADMIN_GEN_PWD="<contraseña-segura>"
--
-- O bien, desde Supabase Dashboard → Settings → Edge Functions → Secrets.
-- Si los secrets no están configurados, la migración omite la creación
-- de usuarios admin (no falla).
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================
-- 1. Columna nivel_admin en perfil_usuario
--    NULL  -> usuario regular
--    'universitario' -> admin de su universidad
--    'general'       -> super-admin del sistema
-- ============================================================

ALTER TABLE identity.perfil_usuario
  ADD COLUMN IF NOT EXISTS nivel_admin TEXT
  CHECK (nivel_admin IN ('universitario', 'general'));

CREATE INDEX IF NOT EXISTS idx_perfil_nivel_admin
  ON identity.perfil_usuario (nivel_admin)
  WHERE nivel_admin IS NOT NULL;

-- ============================================================
-- 2. Seed: dos usuarios admin (idempotente — ON CONFLICT DO NOTHING)
--    Las contraseñas se leen de variables de entorno de Supabase.
--    Si no están configuradas, el bloque se omite sin error.
-- ============================================================

DO $$
DECLARE
  uni_id   uuid;
  gen_id   uuid;
  uni_pwd  text := NULLIF(current_setting('app.admin_uni_pwd', true), '');
  gen_pwd  text := NULLIF(current_setting('app.admin_gen_pwd', true), '');
  uni_mail text := 'admin-uni@unichat.edu.pe';
  gen_mail text := 'admin-general@unichat.edu.pe';
BEGIN
  -- Si las contraseñas no están configuradas, omitir la creación de admins.
  -- En producción, configurar los secrets antes de ejecutar esta migración.
  IF uni_pwd IS NULL OR gen_pwd IS NULL THEN
    RAISE NOTICE '04_phase4: Omitiendo seed de admins — secrets app.admin_uni_pwd / app.admin_gen_pwd no configurados.';
    RETURN;
  END IF;
BEGIN
  ----------------------------------------------------------
  -- Admin Universitario
  ----------------------------------------------------------
  SELECT id INTO uni_id FROM auth.users WHERE email = uni_mail;
  IF uni_id IS NULL THEN
    uni_id := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at,
      confirmation_token, recovery_token,
      email_change_token_new, email_change
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      uni_id,
      'authenticated', 'authenticated',
      uni_mail,
      crypt(uni_pwd, gen_salt('bf')),
      NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"nombre":"Administrador Universitario","username":"admin.uni"}'::jsonb,
      NOW(), NOW(),
      '', '', '', ''
    );

    INSERT INTO auth.identities (
      id, user_id, provider_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) VALUES (
      gen_random_uuid(),
      uni_id, uni_id::text,
      jsonb_build_object('sub', uni_id::text, 'email', uni_mail),
      'email',
      NOW(), NOW(), NOW()
    );
  END IF;

  -- Asegurar fila en usuario_base
  UPDATE identity.usuario_base
     SET rol = 'Administrador',
         nombre = 'Administrador Universitario',
         estado = 'Activo'
   WHERE id = uni_id;

  -- Marcar nivel_admin en perfil
  INSERT INTO identity.perfil_usuario (user_id, handle, nivel_admin)
  VALUES (uni_id, 'admin.uni', 'universitario')
  ON CONFLICT (user_id) DO UPDATE
     SET nivel_admin = 'universitario',
         handle = COALESCE(identity.perfil_usuario.handle, EXCLUDED.handle);

  ----------------------------------------------------------
  -- Admin General
  ----------------------------------------------------------
  SELECT id INTO gen_id FROM auth.users WHERE email = gen_mail;
  IF gen_id IS NULL THEN
    gen_id := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at,
      confirmation_token, recovery_token,
      email_change_token_new, email_change
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      gen_id,
      'authenticated', 'authenticated',
      gen_mail,
      crypt(gen_pwd, gen_salt('bf')),
      NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"nombre":"Administrador General","username":"admin.general"}'::jsonb,
      NOW(), NOW(),
      '', '', '', ''
    );

    INSERT INTO auth.identities (
      id, user_id, provider_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) VALUES (
      gen_random_uuid(),
      gen_id, gen_id::text,
      jsonb_build_object('sub', gen_id::text, 'email', gen_mail),
      'email',
      NOW(), NOW(), NOW()
    );
  END IF;

  UPDATE identity.usuario_base
     SET rol = 'Administrador',
         nombre = 'Administrador General',
         estado = 'Activo'
   WHERE id = gen_id;

  INSERT INTO identity.perfil_usuario (user_id, handle, nivel_admin)
  VALUES (gen_id, 'admin.general', 'general')
  ON CONFLICT (user_id) DO UPDATE
     SET nivel_admin = 'general',
         handle = COALESCE(identity.perfil_usuario.handle, EXCLUDED.handle);

END $$;

-- ============================================================
-- 3. RLS: política para que admins puedan leer perfiles de otros usuarios
-- ============================================================

-- Los admins universitarios pueden leer todos los perfiles de su institución
-- (extender según necesidad cuando se implemente multi-tenant)
CREATE POLICY IF NOT EXISTS "admin_can_read_all_profiles"
  ON identity.perfil_usuario
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM identity.perfil_usuario p
      WHERE p.user_id = auth.uid()
        AND p.nivel_admin IS NOT NULL
    )
  );
