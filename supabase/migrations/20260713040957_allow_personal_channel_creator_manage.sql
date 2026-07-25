-- Keep institutional/admin management intact while allowing personal-channel
-- creators to manage only the rows they own.
ALTER POLICY "conv_update_admin"
ON chat.conversacion
USING (
  EXISTS (
    SELECT 1
    FROM identity.perfil_usuario p
    WHERE p.user_id = (SELECT auth.uid())
      AND p.nivel_admin IS NOT NULL
  )
  OR (tipo = 'canal_personal' AND creado_por = (SELECT auth.uid()))
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM identity.perfil_usuario p
    WHERE p.user_id = (SELECT auth.uid())
      AND p.nivel_admin IS NOT NULL
  )
  OR (tipo = 'canal_personal' AND creado_por = (SELECT auth.uid()))
);

ALTER POLICY "conv_delete_admin"
ON chat.conversacion
USING (
  EXISTS (
    SELECT 1
    FROM identity.perfil_usuario p
    WHERE p.user_id = (SELECT auth.uid())
      AND p.nivel_admin IS NOT NULL
  )
  OR (tipo = 'canal_personal' AND creado_por = (SELECT auth.uid()))
);
