-- Harden the existing personal-email OTP flow without changing auth.users.email.
-- IMPORTANT: review before production. Existing personal_email values are migrated
-- as UNVERIFIED and the legacy profile column is cleared to prevent bypasses.

CREATE TABLE IF NOT EXISTS identity.correo_personal (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  verificado boolean NOT NULL DEFAULT false,
  verificado_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT correo_personal_email_normalized_chk CHECK (email = lower(btrim(email))),
  CONSTRAINT correo_personal_email_format_chk CHECK (
    email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' COLLATE "C"
  ),
  CONSTRAINT correo_personal_verified_at_chk CHECK (
    (verificado AND verificado_at IS NOT NULL)
    OR (NOT verificado AND verificado_at IS NULL)
  )
);

DO $$
BEGIN
  IF EXISTS (
    SELECT lower(btrim(personal_email))
    FROM identity.perfil_usuario
    WHERE personal_email IS NOT NULL AND btrim(personal_email) <> ''
    GROUP BY lower(btrim(personal_email))
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate legacy personal emails must be resolved before this migration';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS correo_personal_email_lower_uidx
  ON identity.correo_personal (lower(email));

ALTER TABLE identity.correo_personal ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE identity.correo_personal FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE identity.correo_personal TO authenticated;

DROP POLICY IF EXISTS correo_personal_select_self ON identity.correo_personal;
CREATE POLICY correo_personal_select_self
ON identity.correo_personal
FOR SELECT TO authenticated
USING ((select auth.uid()) = user_id);

-- Preserve legacy values, but never trust them as verified.
INSERT INTO identity.correo_personal (user_id, email, verificado, verificado_at)
SELECT user_id, lower(btrim(personal_email)), false, NULL
FROM identity.perfil_usuario
WHERE personal_email IS NOT NULL
  AND btrim(personal_email) <> ''
ON CONFLICT (user_id) DO NOTHING;

-- Clear the legacy field only after copying it. The new table is the authority.
UPDATE identity.perfil_usuario
SET personal_email = NULL
WHERE personal_email IS NOT NULL;

-- Users must not restore the legacy bypass through profile updates.
CREATE OR REPLACE FUNCTION identity.prevent_legacy_personal_email_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, identity
AS $$
BEGIN
  IF NEW.personal_email IS NOT NULL THEN
    RAISE EXCEPTION 'personal_email must be managed by the verification service'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_legacy_personal_email_write ON identity.perfil_usuario;
CREATE TRIGGER trg_prevent_legacy_personal_email_write
BEFORE INSERT OR UPDATE OF personal_email ON identity.perfil_usuario
FOR EACH ROW EXECUTE FUNCTION identity.prevent_legacy_personal_email_write();

-- Lock OTP internals away from browser roles. Only the service role may use them.
ALTER TABLE identity.personal_email_otp ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE identity.personal_email_otp FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS personal_email_otp_insert_self ON identity.personal_email_otp;
DROP POLICY IF EXISTS personal_email_otp_select_self ON identity.personal_email_otp;
DROP POLICY IF EXISTS personal_email_otp_update_self ON identity.personal_email_otp;

ALTER TABLE identity.personal_email_otp
  DROP CONSTRAINT IF EXISTS personal_email_otp_attempts_chk;
UPDATE identity.personal_email_otp SET attempts = 5 WHERE attempts > 5;
ALTER TABLE identity.personal_email_otp
  ADD CONSTRAINT personal_email_otp_attempts_chk CHECK (attempts >= 0 AND attempts <= 5);

CREATE INDEX IF NOT EXISTS personal_email_otp_hash_idx
  ON identity.personal_email_otp (code_hash);
CREATE INDEX IF NOT EXISTS personal_email_otp_expires_idx
  ON identity.personal_email_otp (expires_at);

CREATE OR REPLACE FUNCTION public.issue_personal_email_verification(
  p_user_id uuid,
  p_email text,
  p_code_hash text,
  p_expires_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, identity, auth
AS $$
DECLARE
  v_email text := lower(btrim(p_email));
  v_auth_email text;
  v_confirmed_at timestamptz;
  v_request_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  SELECT lower(email), email_confirmed_at
  INTO v_auth_email, v_confirmed_at
  FROM auth.users
  WHERE id = p_user_id;

  IF v_auth_email IS NULL THEN RETURN jsonb_build_object('error', 'UNAUTHORIZED'); END IF;
  IF v_confirmed_at IS NULL THEN RETURN jsonb_build_object('error', 'ACADEMIC_EMAIL_NOT_CONFIRMED'); END IF;
  IF v_email = v_auth_email THEN RETURN jsonb_build_object('error', 'PERSONAL_EMAIL_EQUALS_ACADEMIC'); END IF;
  IF v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' COLLATE "C" THEN
    RETURN jsonb_build_object('error', 'INVALID_EMAIL');
  END IF;

  IF EXISTS (
    SELECT 1 FROM identity.correo_personal
    WHERE lower(email) = v_email AND user_id <> p_user_id
  ) THEN
    RETURN jsonb_build_object('error', 'PERSONAL_EMAIL_ALREADY_IN_USE');
  END IF;

  IF EXISTS (
    SELECT 1 FROM identity.personal_email_otp
    WHERE user_id = p_user_id AND created_at > now() - interval '60 seconds'
  ) THEN
    RETURN jsonb_build_object('error', 'RESEND_NOT_AVAILABLE');
  END IF;

  IF (SELECT count(*) FROM identity.personal_email_otp
      WHERE user_id = p_user_id AND created_at > now() - interval '1 hour') >= 5 THEN
    RETURN jsonb_build_object('error', 'TOO_MANY_REQUESTS');
  END IF;

  UPDATE identity.personal_email_otp
  SET consumed_at = now()
  WHERE user_id = p_user_id AND consumed_at IS NULL;

  INSERT INTO identity.correo_personal (user_id, email, verificado, verificado_at, updated_at)
  VALUES (p_user_id, v_email, false, NULL, now())
  ON CONFLICT (user_id) DO UPDATE
  SET email = EXCLUDED.email, verificado = false, verificado_at = NULL, updated_at = now();

  INSERT INTO identity.personal_email_otp (user_id, email, code_hash, expires_at)
  VALUES (p_user_id, v_email, p_code_hash, p_expires_at)
  RETURNING id INTO v_request_id;

  RETURN jsonb_build_object('ok', true, 'request_id', v_request_id);
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('error', 'PERSONAL_EMAIL_ALREADY_IN_USE');
END;
$$;

CREATE OR REPLACE FUNCTION public.consume_personal_email_verification(
  p_user_id uuid,
  p_code_hash text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, identity
AS $$
DECLARE
  v_otp identity.personal_email_otp%ROWTYPE;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  SELECT * INTO v_otp
  FROM identity.personal_email_otp
  WHERE user_id = p_user_id AND consumed_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'CODE_ALREADY_USED'); END IF;
  IF v_otp.expires_at <= now() THEN
    UPDATE identity.personal_email_otp SET consumed_at = now() WHERE id = v_otp.id;
    RETURN jsonb_build_object('error', 'CODE_EXPIRED');
  END IF;
  IF v_otp.attempts >= 5 THEN RETURN jsonb_build_object('error', 'TOO_MANY_ATTEMPTS'); END IF;

  IF v_otp.code_hash <> p_code_hash THEN
    UPDATE identity.personal_email_otp
    SET attempts = attempts + 1,
        consumed_at = CASE WHEN attempts + 1 >= 5 THEN now() ELSE consumed_at END
    WHERE id = v_otp.id;
    RETURN jsonb_build_object('error', CASE WHEN v_otp.attempts + 1 >= 5 THEN 'TOO_MANY_ATTEMPTS' ELSE 'INVALID_CODE' END);
  END IF;

  UPDATE identity.personal_email_otp SET consumed_at = now() WHERE id = v_otp.id;
  UPDATE identity.correo_personal
  SET verificado = true, verificado_at = now(), updated_at = now()
  WHERE user_id = p_user_id AND email = v_otp.email;

  IF NOT FOUND THEN RETURN jsonb_build_object('error', 'INVALID_CODE'); END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_personal_email_verification(
  p_user_id uuid,
  p_request_id uuid
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, identity
AS $$
  UPDATE identity.personal_email_otp
  SET consumed_at = now()
  WHERE id = p_request_id AND user_id = p_user_id AND consumed_at IS NULL;
$$;

REVOKE ALL ON FUNCTION public.issue_personal_email_verification(uuid, text, text, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.consume_personal_email_verification(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cancel_personal_email_verification(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_personal_email_verification(uuid, text, text, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_personal_email_verification(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.cancel_personal_email_verification(uuid, uuid) TO service_role;

COMMENT ON TABLE identity.correo_personal IS
  'Correo personal secundario del usuario. Solo la verificacion server-side puede modificarlo.';
