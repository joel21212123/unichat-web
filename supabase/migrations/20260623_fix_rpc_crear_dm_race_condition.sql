-- ── Fix rpc_crear_dm: advisory lock para prevenir race condition ────────
-- Problema: sin lock, dos llamadas concurrentes a rpc_crear_dm para el mismo
-- par de usuarios ambas pasan el SELECT de existencia y crean DMs duplicados.
-- Se detectaron 12 DMs duplicados entre el mismo par de usuarios.
--
-- Solución: pg_advisory_xact_lock con una key determinística derivada de los
-- dos user_id ordenados. El lock se libera al final de la transacción, así
-- que una segunda llamada espera a que la primera termine y encuentra el DM
-- recién creado.
--
-- También se añade filtro por titulo = 'Mensaje directo' para evitar
-- emparejar con conversaciones de "Mensajes guardados".

CREATE OR REPLACE FUNCTION public.rpc_crear_dm(p_user_id uuid, p_other_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  v_conv_id uuid;
  v_existing_id uuid;
  v_lock_key bigint;
BEGIN
  -- Advisory lock determinístico para este par de usuarios
  -- Toma los primeros 16 caracteres del hash MD5 de los UUIDs ordenados
  -- y los convierte a bigint para usar como lock key.
  v_lock_key := ('x' || substr(md5(
    CASE WHEN p_user_id > p_other_id
      THEN p_user_id::text || p_other_id::text
      ELSE p_other_id::text || p_user_id::text
    END
  ), 1, 16))::bit(64)::bigint;

  PERFORM pg_advisory_xact_lock(v_lock_key);

  -- Find existing shared private conversation
  -- Solo busca DMs reales (titulo = 'Mensaje directo'), no "Mensajes guardados"
  SELECT cm1.conversacion_id INTO v_existing_id
  FROM chat.conversacion_miembro cm1
  JOIN chat.conversacion_miembro cm2
    ON cm1.conversacion_id = cm2.conversacion_id
   AND cm2.usuario_id = p_other_id
  JOIN chat.conversacion c
    ON c.id = cm1.conversacion_id
   AND c.tipo = 'privada'
   AND c.titulo = 'Mensaje directo'
  WHERE cm1.usuario_id = p_user_id
  LIMIT 1;

  IF FOUND THEN
    RETURN v_existing_id;
  END IF;

  -- Create new DM conversation
  INSERT INTO chat.conversacion (tipo, titulo)
  VALUES ('privada', 'Mensaje directo')
  RETURNING id INTO v_conv_id;

  -- Add both members
  INSERT INTO chat.conversacion_miembro (conversacion_id, usuario_id)
  VALUES (v_conv_id, p_user_id),
         (v_conv_id, p_other_id);

  RETURN v_conv_id;
END;
$$;

-- ── Limpiar DMs duplicados existentes ─────────────────────────────────────
-- Mueve todos los mensajes al DM más antiguo de cada par y elimina los
-- duplicados. Esto es seguro porque:
-- 1. Solo afecta conversaciones 'privada' con titulo 'Mensaje directo'
-- 2. No toca "Mensajes guardados" ni otros tipos
-- 3. Los mensajes se consolidan antes de eliminar las conversaciones extra
--
-- Se usa un array intermedio para evitar el error de PostgreSQL:
-- "cannot use subquery that references table being modified in DELETE"

DO $$
DECLARE
  dup RECORD;
  target_conv_id uuid;
  dup_ids uuid[];
BEGIN
  -- Iterar sobre cada par con duplicados
  FOR dup IN
    SELECT
      LEAST(cm1.usuario_id, cm2.usuario_id) as user_a,
      GREATEST(cm1.usuario_id, cm2.usuario_id) as user_b
    FROM chat.conversacion_miembro cm1
    JOIN chat.conversacion_miembro cm2
      ON cm1.conversacion_id = cm2.conversacion_id
     AND cm2.usuario_id != cm1.usuario_id
    JOIN chat.conversacion c
      ON c.id = cm1.conversacion_id
     AND c.tipo = 'privada'
     AND c.titulo = 'Mensaje directo'
    GROUP BY 1, 2
    HAVING COUNT(DISTINCT cm1.conversacion_id) > 1
  LOOP
    -- Encontrar la conversación más antigua (target)
    SELECT c.id INTO target_conv_id
    FROM chat.conversacion c
    JOIN chat.conversacion_miembro cm1 ON cm1.conversacion_id = c.id AND cm1.usuario_id = dup.user_a
    JOIN chat.conversacion_miembro cm2 ON cm2.conversacion_id = c.id AND cm2.usuario_id = dup.user_b
    WHERE c.tipo = 'privada' AND c.titulo = 'Mensaje directo'
    ORDER BY c.created_at ASC
    LIMIT 1;

    -- Recolectar IDs de los duplicados en un array (evita el problema del DELETE con subquery)
    SELECT array_agg(c.id) INTO dup_ids
    FROM chat.conversacion c
    JOIN chat.conversacion_miembro cm1 ON cm1.conversacion_id = c.id AND cm1.usuario_id = dup.user_a
    JOIN chat.conversacion_miembro cm2 ON cm2.conversacion_id = c.id AND cm2.usuario_id = dup.user_b
    WHERE c.tipo = 'privada' AND c.titulo = 'Mensaje directo'
      AND c.id != target_conv_id;

    -- Mover mensajes de los duplicados al target
    UPDATE chat.mensaje
    SET conversacion_id = target_conv_id
    WHERE conversacion_id = ANY(dup_ids);

    -- Mover reacciones de los duplicados al target
    UPDATE chat.mensaje_reaccion
    SET conversacion_id = target_conv_id
    WHERE conversacion_id = ANY(dup_ids);

    -- Mover lecturas de los duplicados al target
    UPDATE chat.mensaje_lectura
    SET conversacion_id = target_conv_id
    WHERE conversacion_id = ANY(dup_ids);

    -- Eliminar miembros de los duplicados
    DELETE FROM chat.conversacion_miembro
    WHERE conversacion_id = ANY(dup_ids);

    -- Eliminar las conversaciones duplicadas
    DELETE FROM chat.conversacion
    WHERE id = ANY(dup_ids);

    RAISE NOTICE 'Consolidados DMs para par % / % → conservado: % (% duplicados eliminados)',
      dup.user_a, dup.user_b, target_conv_id, array_length(dup_ids, 1);
  END LOOP;
END;
$$;
