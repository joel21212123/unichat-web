-- Unichat: whitelist controlada para correos no institucionales autorizados.
-- No modifica usuarios existentes y no inserta excepciones por defecto.

CREATE TABLE IF NOT EXISTS identity.auth_email_exception (
  email text PRIMARY KEY,
  reason text,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NULL REFERENCES identity.usuario_base(id)
);

ALTER TABLE identity.auth_email_exception ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS auth_email_exception_select_admin ON identity.auth_email_exception;
CREATE POLICY auth_email_exception_select_admin
ON identity.auth_email_exception
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM identity.perfil_usuario p
    WHERE p.user_id = auth.uid()
      AND p.nivel_admin IS NOT NULL
  )
);

DROP POLICY IF EXISTS auth_email_exception_insert_admin ON identity.auth_email_exception;
CREATE POLICY auth_email_exception_insert_admin
ON identity.auth_email_exception
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM identity.perfil_usuario p
    WHERE p.user_id = auth.uid()
      AND p.nivel_admin IS NOT NULL
  )
);

DROP POLICY IF EXISTS auth_email_exception_update_admin ON identity.auth_email_exception;
CREATE POLICY auth_email_exception_update_admin
ON identity.auth_email_exception
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM identity.perfil_usuario p
    WHERE p.user_id = auth.uid()
      AND p.nivel_admin IS NOT NULL
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM identity.perfil_usuario p
    WHERE p.user_id = auth.uid()
      AND p.nivel_admin IS NOT NULL
  )
);

CREATE OR REPLACE FUNCTION public.is_auth_email_allowed(p_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  WITH normalized AS (
    SELECT lower(trim(COALESCE(p_email, ''))) AS email
  )
  SELECT
    split_part(n.email, '@', 2) = ANY (ARRAY['ucvvirtual.edu.pe', 'unichat.edu.pe'])
    OR EXISTS (
      SELECT 1
      FROM identity.auth_email_exception ex
      WHERE ex.email = n.email
        AND ex.enabled = true
    )
  FROM normalized n;
$function$;

REVOKE ALL ON FUNCTION public.is_auth_email_allowed(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_auth_email_allowed(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION identity.fn_sync_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, identity
AS $$
DECLARE
  v_email text := lower(trim(coalesce(NEW.email, '')));
  v_allowed_domains constant text[] := ARRAY['ucvvirtual.edu.pe', 'unichat.edu.pe'];
BEGIN
  IF (
    TG_OP = 'INSERT'
    OR (TG_OP = 'UPDATE' AND NEW.email IS DISTINCT FROM OLD.email)
  ) AND NOT (
    split_part(v_email, '@', 2) = ANY(v_allowed_domains)
    OR EXISTS (
      SELECT 1
      FROM identity.auth_email_exception ex
      WHERE ex.email = v_email
        AND ex.enabled = true
    )
  ) THEN
    RAISE EXCEPTION 'Solo se permite registro con correo institucional o excepcion autorizada'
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

COMMENT ON TABLE identity.auth_email_exception IS
  'Correos no institucionales permitidos explicitamente para autenticacion.';
