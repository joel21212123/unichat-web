-- ── Fix eliminar_usuario_definitivo ─────────────────────────────────────────
-- Problemas corregidos:
--   1. ops.anuncio.autor_id tiene RESTRICT → si el usuario creó anuncios, la
--      función fallaba y el usuario no se podía eliminar. Se añade limpieza
--      previa (SET NULL en anuncios del usuario).
--   2. identity.notificacion no tiene FK a usuario_base → las notificaciones
--      del usuario eliminado quedaban huérfanas. Se añade DELETE.
--   3. identity.institutional_otp FK → auth.users ON DELETE CASCADE funciona,
--      pero solo después del DELETE de auth.users. Para ser explícitos y evitar
--      depender del orden de operaciones, se limpia explícitamente.
--   4. Se eliminan DELETEs manuales redundantes (las tablas con ON DELETE
--      CASCADE se limpian solas al borrar usuario_base). Esto hace el código
--      más mantenible y menos propenso a inconsistencias.
--   5. chat.mensaje y ops.ticket_soporte: la FK es SET NULL (diseño correcto:
--      preservar mensajes anonimizados), pero la función los borraba hard.
--      Se respeta el diseño de la FK: los mensajes se preservan con
--      remitente_id = NULL.

CREATE OR REPLACE FUNCTION public.eliminar_usuario_definitivo(target_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth', 'identity', 'academic', 'chat', 'ops', 'security', 'social'
AS $$
DECLARE
  v_nombre text;
  v_uid    uuid := target_user_id;  -- copia en variable local para evitar ambigüedad
BEGIN
  -- Solo administradores
  IF NOT EXISTS (
    SELECT 1 FROM identity.perfil_usuario
    WHERE user_id = auth.uid() AND nivel_admin IS NOT NULL
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'No autorizado');
  END IF;

  -- Guardar nombre para el log
  SELECT nombre INTO v_nombre
  FROM identity.usuario_base WHERE id = v_uid;

  -- ── 1. Anuncios: RESTRICT → limpiar antes de borrar usuario_base ──────────
  --     SET NULL permite que los anuncios sobrevivan sin autor
  UPDATE ops.anuncio SET autor_id = NULL WHERE autor_id = v_uid;

  -- ── 2. Notificaciones: sin FK → limpiar manualmente ──────────────────────
  DELETE FROM identity.notificacion WHERE usuario_id = v_uid;

  -- ── 3. OTP institucional: FK a auth.users no a usuario_base ──────────────
  --     Se limpia explícitamente para ser explícito sobre el orden
  DELETE FROM identity.institutional_otp WHERE user_id = v_uid;

  -- ── 4. Borrar de auth.users (GoTrue triggers manejan auth.identities, ─────
  --        auth.sessions, auth.refresh_tokens, auth.mfa_factors, etc.)
  DELETE FROM auth.users WHERE id = v_uid;

  -- ── 5. Borrar de usuario_base ────────────────────────────────────────────
  --     ON DELETE CASCADE limpia automáticamente:
  --       identity.perfil_usuario, identity.email_verification,
  --       identity.credenciales, chat.conversacion_miembro, chat.mensaje_lectura,
  --       chat.mensaje_reaccion, chat.mensaje_voto, chat.sala_voz_participante,
  --       chat.sticker, chat.sticker_pack, chat.signalr_conexion,
  --       social.contacto, social.estado_usuario, social.silencio_usuario,
  --       social.bloqueo_usuario, social.historia, social.historia_vista,
  --       social.user_media, social.usuario_tema,
  --       academic.grupo_miembro, academic.matricula,
  --       security.preferencias_usuario, security.preferencias_kv,
  --       security.solicitud_eliminacion, ops.anuncio_lectura
  --
  --     ON DELETE SET NULL (anonimiza, no borra):
  --       chat.mensaje (remitente_id = NULL)  ← preserva historial de chats
  --       chat.conversacion (creado_por = NULL)
  --       chat.espacio (creado_por = NULL)
  --       ops.ticket_soporte (usuario_id = NULL)  ← preserva tickets
  --       ops.anuncio_institucional (creado_por = NULL)
  --       academic.curso (docente_id = NULL)
  --       academic.grupo_academico (docente_id = NULL)
  --       security.auditoria (actor_id = NULL)
  DELETE FROM identity.usuario_base WHERE id = v_uid;

  RETURN jsonb_build_object('ok', true, 'nombre', v_nombre);

EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;
