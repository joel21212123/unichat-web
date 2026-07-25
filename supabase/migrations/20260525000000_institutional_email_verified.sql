-- CRÍTICO-2: Añadir columna de verificación institucional server-side.
-- Fuente de verdad para institutional_email_verified (complementa localStorage).
-- La columna puede no existir en instancias antiguas → IF NOT EXISTS es seguro.

ALTER TABLE identity.perfil_usuario
  ADD COLUMN IF NOT EXISTS institutional_email_verified boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_perfil_institutional_verified
  ON identity.perfil_usuario (user_id)
  WHERE institutional_email_verified = true;

COMMENT ON COLUMN identity.perfil_usuario.institutional_email_verified IS
  'true si el usuario verificó un correo con dominio institucional mediante OTP. Fuente de verdad server-side.';
