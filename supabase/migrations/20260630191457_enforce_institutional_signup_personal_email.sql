-- Require institutional email for new Auth users and store personal email separately.
-- Non-destructive: existing users are not modified.

ALTER TABLE identity.perfil_usuario
  ADD COLUMN IF NOT EXISTS personal_email text;

ALTER TABLE identity.perfil_usuario
  DROP CONSTRAINT IF EXISTS perfil_usuario_personal_email_format_chk;

ALTER TABLE identity.perfil_usuario
  ADD CONSTRAINT perfil_usuario_personal_email_format_chk
  CHECK (
    personal_email IS NULL
    OR personal_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
  );

CREATE OR REPLACE FUNCTION identity.fn_sync_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, identity
AS $$
DECLARE
  v_email text := lower(coalesce(NEW.email, ''));
  v_domain text := split_part(lower(coalesce(NEW.email, '')), '@', 2);
  v_allowed_domains constant text[] := ARRAY['ucvvirtual.edu.pe', 'unichat.edu.pe'];
BEGIN
  IF (
    TG_OP = 'INSERT'
    OR (TG_OP = 'UPDATE' AND NEW.email IS DISTINCT FROM OLD.email)
  ) AND NOT (v_domain = ANY(v_allowed_domains)) THEN
    RAISE EXCEPTION 'Solo se permite registro con correo institucional'
      USING ERRCODE = 'check_violation';
  END IF;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO identity.usuario_base (id, institutional_email, nombre, rol, estado, created_at)
    VALUES (
      NEW.id,
      v_email,
      COALESCE(NEW.raw_user_meta_data->>'nombre', v_email),
      'Alumno',
      CASE WHEN NEW.email_confirmed_at IS NULL THEN 'Pendiente' ELSE 'Activo' END,
      NEW.created_at
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO identity.perfil_usuario (user_id, handle)
    VALUES (
      NEW.id,
      COALESCE(
        NEW.raw_user_meta_data->>'username',
        regexp_replace(split_part(v_email, '@', 1), '[^a-z0-9_.]', '', 'g')
      )
    )
    ON CONFLICT (user_id) DO NOTHING;

    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL THEN
      UPDATE identity.usuario_base
      SET estado = 'Activo', email_verified_at = NEW.email_confirmed_at
      WHERE id = NEW.id AND estado = 'Pendiente';
    END IF;

    IF NEW.email IS DISTINCT FROM OLD.email THEN
      UPDATE identity.usuario_base
      SET institutional_email = v_email
      WHERE id = NEW.id;
    END IF;

    RETURN NEW;
  END IF;

  RETURN NEW;
END $$;

COMMENT ON COLUMN identity.perfil_usuario.personal_email IS
  'Optional personal contact email. Authentication must continue using institutional_email.';
