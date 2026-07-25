-- UniChat: OTP propio para verificar correo personal sin crear usuarios auth.
-- No modifica datos existentes.

CREATE TABLE IF NOT EXISTS identity.personal_email_otp (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES identity.usuario_base(id) ON DELETE CASCADE,
  email text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz NULL,
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT personal_email_otp_email_format_chk CHECK (
    email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$'
  ),
  CONSTRAINT personal_email_otp_attempts_chk CHECK (attempts >= 0 AND attempts <= 10)
);

CREATE INDEX IF NOT EXISTS personal_email_otp_user_created_idx
  ON identity.personal_email_otp (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS personal_email_otp_active_idx
  ON identity.personal_email_otp (user_id, email, expires_at DESC)
  WHERE consumed_at IS NULL;

ALTER TABLE identity.personal_email_otp ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON TABLE identity.personal_email_otp TO authenticated;

DROP POLICY IF EXISTS personal_email_otp_insert_self ON identity.personal_email_otp;
CREATE POLICY personal_email_otp_insert_self
ON identity.personal_email_otp
FOR INSERT
TO authenticated
WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS personal_email_otp_select_self ON identity.personal_email_otp;
CREATE POLICY personal_email_otp_select_self
ON identity.personal_email_otp
FOR SELECT
TO authenticated
USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS personal_email_otp_update_self ON identity.personal_email_otp;
CREATE POLICY personal_email_otp_update_self
ON identity.personal_email_otp
FOR UPDATE
TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id);

COMMENT ON TABLE identity.personal_email_otp IS
  'Codigos OTP para verificar correo personal sin registrar ese correo en auth.users.';
