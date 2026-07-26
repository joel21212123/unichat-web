-- Rol "Soporte Técnico": acceso de lectura a adjuntos de conversaciones de soporte.
-- (El INSERT de storage ya solo valida que la carpeta de usuario sea la propia
--  auth.uid() — igual que para cualquier otro chat — el control real de "solo el
--  agente asignado puede intervenir" ya queda aplicado en chat.mensaje INSERT.)

CREATE POLICY chat_media_select_soporte
  ON storage.objects
  FOR SELECT
  USING (
    bucket_id = 'chat-media'
    AND identity.is_soporte()
    AND EXISTS (
      SELECT 1 FROM chat.conversacion c
      WHERE c.id::text = (storage.foldername(objects.name))[1] AND c.tipo = 'soporte'
    )
  );
