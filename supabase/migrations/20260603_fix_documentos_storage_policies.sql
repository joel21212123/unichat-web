-- ── C2: Fix políticas del bucket documentos ────────────────────────────────
-- Problema: Las 3 políticas (select/insert/delete) solo verificaban bucket_id,
--           permitiendo a cualquier authenticated leer, subir o borrar cualquier
--           documento académico.
-- Fix:
--   docs_select:  solo miembros del grupo académico al que pertenece el doc + admins
--   docs_insert:  solo el propio usuario (subcarpeta[1] = userId)
--   docs_delete:  solo el uploader (owner_id) o admin

DO $$
DECLARE
  pol_exists boolean;
BEGIN
  -- ── 1. Reemplazar docs_select ─────────────────────────────────────────────
  SELECT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'docs_select'
  ) INTO pol_exists;
  IF pol_exists THEN
    DROP POLICY IF EXISTS "docs_select" ON storage.objects;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'docs_select'
  ) THEN
    CREATE POLICY "docs_select" ON storage.objects FOR SELECT
      USING (
        bucket_id = 'documentos'::text
        AND (
          EXISTS (
            SELECT 1 FROM academic.documento d
            JOIN academic.grupo_miembro gm ON gm.grupo_id = d.grupo_id
            WHERE gm.usuario_id = auth.uid()
          )
          OR EXISTS (
            SELECT 1 FROM identity.perfil_usuario
            WHERE user_id = auth.uid() AND nivel_admin IS NOT NULL
          )
        )
      );
  END IF;

  -- ── 2. Reemplazar docs_insert ─────────────────────────────────────────────
  SELECT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'docs_insert'
  ) INTO pol_exists;
  IF pol_exists THEN
    DROP POLICY IF EXISTS "docs_insert" ON storage.objects;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'docs_insert'
  ) THEN
    CREATE POLICY "docs_insert" ON storage.objects FOR INSERT
      WITH CHECK (
        bucket_id = 'documentos'::text
        AND (storage.foldername(name))[1] = auth.uid()::text
      );
  END IF;

  -- ── 3. Reemplazar docs_delete ─────────────────────────────────────────────
  SELECT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'docs_delete'
  ) INTO pol_exists;
  IF pol_exists THEN
    DROP POLICY IF EXISTS "docs_delete" ON storage.objects;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'docs_delete'
  ) THEN
    CREATE POLICY "docs_delete" ON storage.objects FOR DELETE
      USING (
        bucket_id = 'documentos'::text
        AND (
          owner_id = auth.uid()::text
          OR EXISTS (
            SELECT 1 FROM identity.perfil_usuario
            WHERE user_id = auth.uid() AND nivel_admin IS NOT NULL
          )
        )
      );
  END IF;
END $$;
