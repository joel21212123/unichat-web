-- ── C3: Crear bucket stories + políticas ───────────────────────────────────
-- Problema: El código (personal/service.ts) asume que el bucket 'stories'
--           existe, pero no estaba creado en producción.
--           La funcionalidad de historias fallaba en runtime al subir imágenes.
-- Fix: Crear el bucket con políticas de ownership y visibilidad por contactos.

DO $$
DECLARE
  bucket_exists boolean;
  pol_exists boolean;
BEGIN
  -- ── 1. Crear el bucket si no existe ───────────────────────────────────────
  SELECT EXISTS (
    SELECT 1 FROM storage.buckets WHERE name = 'stories'
  ) INTO bucket_exists;

  IF NOT bucket_exists THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'stories',
      'stories',
      true,
      5242880,  -- 5 MB
      ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']::text[]
    );
  END IF;

  -- ── 2. Política SELECT: solo contactos aceptados del dueño de la historia ─
  --     Path del storage: userId/timestamp.ext → foldername[1] = userId
  --     Se verifica que el viewer sea contacto aceptado del usuario dueño.
  SELECT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'stories_select_contacts'
  ) INTO pol_exists;

  IF pol_exists THEN
    DROP POLICY IF EXISTS "stories_select_contacts" ON storage.objects;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'stories_select_contacts'
  ) THEN
    CREATE POLICY "stories_select_contacts" ON storage.objects FOR SELECT
      USING (
        bucket_id = 'stories'::text
        AND EXISTS (
          SELECT 1 FROM social.historia h
          JOIN social.contacto c ON (
            (c.solicitante_id = auth.uid() AND c.receptor_id = h.usuario_id)
            OR (c.receptor_id = auth.uid() AND c.solicitante_id = h.usuario_id)
          )
          WHERE c.estado = 'aceptado'
            AND h.expires_at > now()
            AND h.usuario_id::text = (storage.foldername(name))[1]
        )
      );
  END IF;

  -- ── 3. Política INSERT: solo el propio usuario (subcarpeta[1] = userId) ──
  --     Path: userId/timestamp.ext → foldername[1] = userId
  SELECT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'stories_insert_own'
  ) INTO pol_exists;

  IF pol_exists THEN
    DROP POLICY IF EXISTS "stories_insert_own" ON storage.objects;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'stories_insert_own'
  ) THEN
    CREATE POLICY "stories_insert_own" ON storage.objects FOR INSERT
      WITH CHECK (
        bucket_id = 'stories'::text
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;

  -- ── 4. Política DELETE: solo el propio usuario ────────────────────────────
  SELECT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'stories_delete_own'
  ) INTO pol_exists;

  IF pol_exists THEN
    DROP POLICY IF EXISTS "stories_delete_own" ON storage.objects;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'stories_delete_own'
  ) THEN
    CREATE POLICY "stories_delete_own" ON storage.objects FOR DELETE
      USING (
        bucket_id = 'stories'::text
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;
END $$;
