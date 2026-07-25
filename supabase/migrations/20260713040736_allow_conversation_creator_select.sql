-- Allow a conversation creator to read the row returned by INSERT before the
-- subsequent membership insert. Existing members keep their current access.
ALTER POLICY "conv_select_member"
ON chat.conversacion
USING (
  creado_por = (SELECT auth.uid())
  OR id IN (
    SELECT conversacion_id
    FROM chat.conversacion_miembro
    WHERE usuario_id = (SELECT auth.uid())
  )
);
