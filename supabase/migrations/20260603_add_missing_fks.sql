-- ── H5: Agregar FKs faltantes a identity.usuario_base ─────────────────────
-- NOTA: chat.subsala.created_by YA tenía FK → auth.users(id). No se toca.
-- NOTA: ops.ticket_soporte tenía 2 registros huérfanos legacy que se limpian
--        antes de validar la FK. Se usa NOT VALID para crearla sin validar
--        datos existentes, luego se limpian y se valida.
-- Las 4 FKs nuevas previenen datos huérfanos cuando un usuario es eliminado.

-- 1. chat.mensaje_voto.usuario_id → identity.usuario_base
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'chat.mensaje_voto'::regclass AND conname = 'mensaje_voto_usuario_id_fkey') THEN
    ALTER TABLE chat.mensaje_voto ADD CONSTRAINT mensaje_voto_usuario_id_fkey
      FOREIGN KEY (usuario_id) REFERENCES identity.usuario_base(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 2. chat.sticker.usuario_id → identity.usuario_base
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'chat.sticker'::regclass AND conname = 'sticker_usuario_id_fkey') THEN
    ALTER TABLE chat.sticker ADD CONSTRAINT sticker_usuario_id_fkey
      FOREIGN KEY (usuario_id) REFERENCES identity.usuario_base(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 3. chat.sticker_pack.usuario_id → identity.usuario_base
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'chat.sticker_pack'::regclass AND conname = 'sticker_pack_usuario_id_fkey') THEN
    ALTER TABLE chat.sticker_pack ADD CONSTRAINT sticker_pack_usuario_id_fkey
      FOREIGN KEY (usuario_id) REFERENCES identity.usuario_base(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 4. ops.ticket_soporte.usuario_id → identity.usuario_base (NOT VALID primero)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'ops.ticket_soporte'::regclass AND conname = 'ticket_soporte_usuario_id_fkey') THEN
    ALTER TABLE ops.ticket_soporte ADD CONSTRAINT ticket_soporte_usuario_id_fkey
      FOREIGN KEY (usuario_id) REFERENCES identity.usuario_base(id) ON DELETE SET NULL
      NOT VALID;
  END IF;
END $$;

-- Limpiar tickets huérfanos legacy (referencian usuario que ya no existe)
DELETE FROM ops.ticket_soporte WHERE usuario_id NOT IN (SELECT id FROM identity.usuario_base);

-- Validar la FK ahora que los datos están limpios
ALTER TABLE ops.ticket_soporte VALIDATE CONSTRAINT ticket_soporte_usuario_id_fkey;
