-- ── C1: Fix política chat_media_insert ────────────────────────────────────
-- Problema: cualquier authenticated podía subir a cualquier path del bucket.
-- Fix: verificar que la subcarpeta[2] del path sea el userId del usuario.
-- El path es: conversacionId/userId/timestamp-random.ext
-- storage.foldername(name)[1] = conversacionId  (índice 1)
-- storage.foldername(name)[2] = userId           (índice 2)

DO $$
DECLARE
  pol_exists boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'chat_media_insert'
  ) INTO pol_exists;

  IF pol_exists THEN
    DROP POLICY IF EXISTS "chat_media_insert" ON storage.objects;
  END IF;

  -- Solo recrear si NO existe ya la política corregida
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'chat_media_insert'
  ) THEN
    CREATE POLICY "chat_media_insert" ON storage.objects FOR INSERT
      WITH CHECK (
        bucket_id = 'chat-media'::text
        AND (storage.foldername(name))[2] = auth.uid()::text
      );
  END IF;
END $$;
