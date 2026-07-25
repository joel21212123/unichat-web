-- Allow definitive user deletion to preserve support tickets.
-- The FK is ON DELETE SET NULL, so the column must be nullable.
ALTER TABLE ops.ticket_soporte
  ALTER COLUMN usuario_id DROP NOT NULL;

COMMENT ON COLUMN ops.ticket_soporte.usuario_id IS
  'Nullable so support tickets can be preserved when a user is deleted definitively.';
