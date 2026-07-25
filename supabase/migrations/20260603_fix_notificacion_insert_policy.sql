-- ── H6: Restringir INSERT en identity.notificacion ────────────────────────
-- Antes: WITH CHECK (true) — cualquier authenticated podía crear notificaciones
--        para cualquier usuario (spam, phishing, suplantación de sistema).
-- Ahora: solo el propio usuario puede insertar notificaciones dirigidas a sí mismo.
--
-- IMPACTO FUNCIONAL: El envío cross-user de notificaciones (ej: "Nueva solicitud
-- de contacto" en contacts/service.ts) dejará de funcionar por esta vía.
-- El código ya tiene .catch(() => {}) para manejar este caso.
-- Para restaurar notificaciones cross-user, crear un SECURITY DEFINER RPC
-- específico (no INSERT directo a la tabla).

DO $$
DECLARE pol_exists boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'identity' AND tablename = 'notificacion' AND policyname = 'notif_insert_auth'
  ) INTO pol_exists;
  IF pol_exists THEN
    DROP POLICY IF EXISTS "notif_insert_auth" ON identity.notificacion;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'identity' AND tablename = 'notificacion' AND policyname = 'notif_insert_auth'
  ) THEN
    CREATE POLICY "notif_insert_auth" ON identity.notificacion FOR INSERT
      WITH CHECK (usuario_id = auth.uid());
  END IF;
END $$;
