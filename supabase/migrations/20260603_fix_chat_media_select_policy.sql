-- ── H4: Restringir chat_media_select a miembros de la conversación ────────
-- Antes: cualquier authenticated podía LISTAR todos los archivos del bucket
--        chat-media y ver sus paths, nombres y metadatos.
-- Ahora: solo miembros de la conversación cuyo ID coincide con foldername[1]
--        del path del archivo (path: conversacionId/usuarioId/...).

DO $$
DECLARE pol_exists boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'chat_media_select'
  ) INTO pol_exists;
  IF pol_exists THEN
    DROP POLICY IF EXISTS "chat_media_select" ON storage.objects;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'chat_media_select'
  ) THEN
    CREATE POLICY "chat_media_select" ON storage.objects FOR SELECT
      USING (
        bucket_id = 'chat-media'::text
        AND EXISTS (
          SELECT 1 FROM chat.conversacion_miembro cm
          WHERE cm.conversacion_id::text = (storage.foldername(name))[1]
            AND cm.usuario_id = auth.uid()
        )
      );
  END IF;
END $$;
