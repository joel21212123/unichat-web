-- Fix rpc_get_canal_conversacion ambiguity.
-- Non-destructive: recreates function body only; no tables or data are dropped.

CREATE OR REPLACE FUNCTION public.rpc_get_canal_conversacion(p_canal_id uuid)
RETURNS TABLE(conversacion_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_conv_id uuid;
  v_nombre text;
BEGIN
  SELECT conv.id
    INTO v_conv_id
    FROM chat.conversacion AS conv
   WHERE conv.canal_id = p_canal_id
   LIMIT 1;

  IF v_conv_id IS NULL THEN
    SELECT c.nombre
      INTO v_nombre
      FROM chat.canal AS c
     WHERE c.id = p_canal_id;

    INSERT INTO chat.conversacion(titulo, tipo, canal_id, creado_por)
    VALUES (v_nombre, 'grupal', p_canal_id, auth.uid())
    RETURNING chat.conversacion.id INTO v_conv_id;
  END IF;

  INSERT INTO chat.conversacion_miembro(conversacion_id, usuario_id)
  VALUES (v_conv_id, auth.uid())
  ON CONFLICT DO NOTHING;

  RETURN QUERY
  SELECT v_conv_id AS conversacion_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rpc_get_canal_conversacion(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rpc_get_canal_conversacion(uuid) TO authenticated;
