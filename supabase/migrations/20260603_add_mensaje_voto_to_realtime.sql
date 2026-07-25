-- ── C4: Agregar chat.mensaje_voto a la publicación Realtime ────────────────
-- Problema: El frontend se suscribe a postgres_changes en chat.mensaje_voto,
--           pero la tabla no estaba incluida en supabase_realtime.
--           Las encuestas nunca se actualizaban en vivo para los usuarios.
-- Fix: Agregar la tabla a la publicación (idempotente: no falla si ya existe).

DO $$
DECLARE
  already_present boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'chat'
      AND tablename = 'mensaje_voto'
  ) INTO already_present;

  IF NOT already_present THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE chat.mensaje_voto;
  END IF;
END $$;
