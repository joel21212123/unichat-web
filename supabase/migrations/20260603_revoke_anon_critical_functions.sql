-- ── H1: Revocar anon de funciones SECURITY DEFINER críticas ───────────────
-- Revoca EXECUTE de PUBLIC (que hereda anon) y regrant a authenticated.
-- Funciones que NUNCA deben ser invocables sin autenticación.

-- 1. chat.fn_notificar_mensaje() — envía notificaciones en vivo
REVOKE EXECUTE ON FUNCTION chat.fn_notificar_mensaje() FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION chat.fn_notificar_mensaje() TO authenticated;

-- 2. identity.fn_sync_auth_user() — trigger interno de sync auth→identity
REVOKE EXECUTE ON FUNCTION identity.fn_sync_auth_user() FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION identity.fn_sync_auth_user() TO authenticated;

-- 3. identity.is_admin() — revela si un usuario es admin
REVOKE EXECUTE ON FUNCTION identity.is_admin() FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION identity.is_admin() TO authenticated;

-- 4. public.eliminar_usuario_definitivo(uuid) — ELIMINA usuario + todos sus datos
REVOKE EXECUTE ON FUNCTION public.eliminar_usuario_definitivo(uuid) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.eliminar_usuario_definitivo(uuid) TO authenticated;

-- 5. public.verify_institutional_otp(text, text) — verifica OTP institucional
REVOKE EXECUTE ON FUNCTION public.verify_institutional_otp(text, text) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION public.verify_institutional_otp(text, text) TO authenticated;

-- NOTA: suspender_usuario y reactivar_usuario YA estaban protegidos
--       (migración 20260602164531 secure_suspender_reactivar).
--       No requieren cambios.
