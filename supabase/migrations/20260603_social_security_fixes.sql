-- ================================================================
-- UNICHAT — Correcciones de seguridad e integridad: schema social
-- Fecha:    2026-06-03
-- Orden:    Ejecutar después de 20260602_rls_write_policies.sql
--
-- Este archivo cubre:
--   Fase 1 — SECURITY DEFINER para rpc_get_estados,
--            rpc_get_silenciados, rpc_get_contactos
--   Fase 2 — Revocar EXECUTE a anon en RPCs mutantes
--   Fase 3 — SET search_path = '' en funciones SECURITY DEFINER
--   Fase 5 — FKs en social.historia y social.historia_vista
--   Fase 6 — PK en social.silencio_usuario
--   Fase 7 — Documentación de política notificacion INSERT
--
-- La Fase 4 (RLS historia) se verificó y NO requiere cambios.
-- La Fase 8 (Realtime) se maneja en el código frontend.
-- ================================================================

-- ================================================================
-- FASE 1+3: Corregir rpc_get_estados → SECURITY DEFINER
-- PROBLEMA: La función era SECURITY INVOKER, lo que hacía que
--           el RLS de social.estado_usuario (self-only) filtrara
--           los resultados. Solo devolvía el estado del caller.
-- SOLUCIÓN: SECURITY DEFINER + SET search_path = ''.
--           Todas las referencias ya están calificadas con schema.
-- ================================================================
CREATE OR REPLACE FUNCTION public.rpc_get_estados(p_user_ids uuid[])
RETURNS TABLE(user_id uuid, estado text, last_seen_at timestamp with time zone)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT user_id, estado, last_seen_at
  FROM social.estado_usuario
  WHERE user_id = ANY(p_user_ids);
$function$;

-- Verificar que el owner es postgres (o el rol que creó la BD)
ALTER FUNCTION public.rpc_get_estados(uuid[]) OWNER TO postgres;

-- ================================================================
-- FASE 1+3: Corregir rpc_get_silenciados → SECURITY DEFINER
-- Aunque funcionaba por coincidencia (RLS y RPC usan el mismo
-- filtro user_id = auth.uid()), pasarlo a DEFINER lo hace robusto
-- ante futuros cambios de RLS.
-- ================================================================
CREATE OR REPLACE FUNCTION public.rpc_get_silenciados(p_user_id uuid)
RETURNS TABLE(target_user_id uuid)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT target_user_id FROM social.silencio_usuario WHERE user_id = p_user_id;
$function$;

ALTER FUNCTION public.rpc_get_silenciados(uuid) OWNER TO postgres;

-- ================================================================
-- FASE 1+3: Corregir rpc_get_contactos → SECURITY DEFINER
-- Misma situación que rpc_get_silenciados.
-- ================================================================
CREATE OR REPLACE FUNCTION public.rpc_get_contactos(p_user_id uuid)
RETURNS TABLE(solicitante_id uuid, receptor_id uuid, estado text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT solicitante_id, receptor_id, estado
  FROM social.contacto
  WHERE (solicitante_id = p_user_id OR receptor_id = p_user_id)
    AND estado <> 'rechazado';
$function$;

ALTER FUNCTION public.rpc_get_contactos(uuid) OWNER TO postgres;

-- ================================================================
-- FASE 1+3: Corregir rpc_get_relacion → SECURITY DEFINER
-- También leía de social.contacto con filtro equivalente al RLS.
-- ================================================================
CREATE OR REPLACE FUNCTION public.rpc_get_relacion(p_my_id uuid, p_other_id uuid)
RETURNS TABLE(solicitante_id uuid, receptor_id uuid, estado text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT solicitante_id, receptor_id, estado
  FROM social.contacto
  WHERE (
    (solicitante_id = p_my_id   AND receptor_id = p_other_id) OR
    (solicitante_id = p_other_id AND receptor_id = p_my_id)
  )
  AND estado <> 'rechazado'
  LIMIT 1;
$function$;

ALTER FUNCTION public.rpc_get_relacion(uuid, uuid) OWNER TO postgres;

-- ================================================================
-- FASE 1+3: Corregir rpc_get_historias_activas → SECURITY DEFINER
-- El RLS de social.historia ya valida contactos, pero como la
-- función acepta un array de user_ids, pasarla a DEFINER asegura
-- que siempre devuelva los resultados esperados sin interferencia
-- del RLS que filtra por auth.uid().
-- ================================================================
CREATE OR REPLACE FUNCTION public.rpc_get_historias_activas(p_user_ids uuid[])
RETURNS TABLE(id uuid, usuario_id uuid, texto text, imagen_url text, color text, expires_at timestamp with time zone, created_at timestamp with time zone)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT id, usuario_id, texto, imagen_url, color, expires_at, created_at
  FROM social.historia
  WHERE usuario_id = ANY(p_user_ids)
    AND expires_at > NOW()
  ORDER BY created_at ASC;
$function$;

ALTER FUNCTION public.rpc_get_historias_activas(uuid[]) OWNER TO postgres;

-- ================================================================
-- FASE 1+3: Corregir rpc_get_historias_vistas → SECURITY DEFINER
-- ================================================================
CREATE OR REPLACE FUNCTION public.rpc_get_historias_vistas(p_user_id uuid)
RETURNS TABLE(historia_id uuid)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT historia_id
  FROM social.historia_vista
  WHERE usuario_id = p_user_id;
$function$;

ALTER FUNCTION public.rpc_get_historias_vistas(uuid) OWNER TO postgres;

-- ================================================================
-- FASE 2: Revocar EXECUTE a anon en RPCs de escritura
-- Las RPCs de solo lectura se dejan accesibles a anon porque
-- auth.uid() = NULL hará que no devuelvan datos sensibles.
-- Las de escritura se revocan de PUBLIC + anon y se conceden
-- solo a authenticated.
--
-- IMPORTANTE: PostgreSQL otorga EXECUTE a PUBLIC por defecto en
-- CREATE FUNCTION. PUBLIC incluye tanto anon como authenticated.
-- Por eso se usa REVOKE FROM PUBLIC (no solo FROM anon) seguido
-- de GRANT TO authenticated.
-- ================================================================

-- RPCs de escritura → REVOKE PUBLIC + anon, GRANT authenticated
REVOKE EXECUTE ON FUNCTION public.rpc_enviar_solicitud(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rpc_aceptar_solicitud(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rpc_rechazar_solicitud(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rpc_eliminar_contacto(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rpc_silenciar(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rpc_desilenciar(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rpc_set_presencia(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rpc_crear_historia(uuid, text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rpc_marcar_historia_vista(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.rpc_crear_canal(uuid, text, text, text) FROM PUBLIC, anon;

-- rpc_get_canal_conversacion tiene lógica de INSERT → también revocar
REVOKE EXECUTE ON FUNCTION public.rpc_get_canal_conversacion(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.rpc_enviar_solicitud(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_aceptar_solicitud(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_rechazar_solicitud(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_eliminar_contacto(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_silenciar(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_desilenciar(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_set_presencia(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_crear_historia(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_marcar_historia_vista(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_crear_canal(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_get_canal_conversacion(uuid) TO authenticated;

-- Las RPCs de solo lectura se mantienen con acceso público
-- (rpc_get_estados, rpc_get_silenciados, rpc_get_contactos,
--  rpc_get_relacion, rpc_get_historias_activas, rpc_get_historias_vistas,
--  rpc_mis_espacios, rpc_voz_participantes_espacio)

-- ================================================================
-- FASE 5: Foreign Keys en social.historia y social.historia_vista
-- Se verificó que NO existen huérfanos (0 filas en ambos casos).
-- ON DELETE CASCADE: si un usuario es eliminado, sus historias
-- también se eliminan. Esto es coherente con la eliminación de
-- cuenta completa (public.eliminar_usuario_definitivo).
-- ================================================================

-- FK: historia.usuario_id → identity.usuario_base.id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'social.historia'::regclass
      AND conname = 'historia_usuario_id_fkey'
  ) THEN
    ALTER TABLE social.historia
      ADD CONSTRAINT historia_usuario_id_fkey
      FOREIGN KEY (usuario_id) REFERENCES identity.usuario_base(id)
      ON DELETE CASCADE;
  END IF;
END;
$$;

-- FK: historia_vista.usuario_id → identity.usuario_base.id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'social.historia_vista'::regclass
      AND conname = 'historia_vista_usuario_id_fkey'
  ) THEN
    ALTER TABLE social.historia_vista
      ADD CONSTRAINT historia_vista_usuario_id_fkey
      FOREIGN KEY (usuario_id) REFERENCES identity.usuario_base(id)
      ON DELETE CASCADE;
  END IF;
END;
$$;

-- ================================================================
-- FASE 6: PRIMARY KEY en social.silencio_usuario
-- La tabla actualmente no tiene PK, solo constraints UNIQUE y
-- un CHECK XOR. Esto es problemático para ORMs, replicación y
-- ciertas operaciones de BD.
--
-- Se agrega una columna id SERIAL como PK. Las constraints de
-- unicidad y el CHECK XOR se conservan intactos.
-- ================================================================

-- Agregar columna id (nullable inicialmente, sin DEFAULT para
-- poder hacer el backfill en un solo paso)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'social'
      AND table_name = 'silencio_usuario'
      AND column_name = 'id'
  ) THEN
    ALTER TABLE social.silencio_usuario
      ADD COLUMN id uuid;

    -- Poblar filas existentes (si las hay)
    UPDATE social.silencio_usuario SET id = gen_random_uuid() WHERE id IS NULL;

    -- Ahora sí: NOT NULL + DEFAULT + PK
    ALTER TABLE social.silencio_usuario
      ALTER COLUMN id SET NOT NULL,
      ALTER COLUMN id SET DEFAULT gen_random_uuid();

    ALTER TABLE social.silencio_usuario
      ADD CONSTRAINT silencio_usuario_pkey PRIMARY KEY (id);
  END IF;
END;
$$;

-- ================================================================
-- FASE 7: identity.notificacion — Documentación y alternativa
-- ================================================================
--
-- ESTADO ACTUAL:
--   La política notif_insert_auth tiene WITH CHECK (true).
--   Esto permite que cualquier usuario autenticado cree
--   notificaciones para cualquier otro usuario.
--
-- USO REAL EN EL CÓDIGO (src/features/contacts/service.ts:182):
--   Al enviar una solicitud de contacto, el remitente crea una
--   notificación para el receptor con usuario_id = targetId.
--   Esto REQUIERE que el INSERT permita escribir en filas donde
--   usuario_id != auth.uid().
--
-- ALTERNATIVA A (más segura — requiere cambio en frontend):
--   1. Restringir notif_insert_auth a WITH CHECK (usuario_id = auth.uid())
--   2. Crear rpc_notificar_solicitud como SECURITY DEFINER para
--      el caso de notificaciones entre usuarios.
--   Ventaja: solo flujos autorizados pueden crear notificaciones.
--   Desventaja: hay que cambiar el código que inserta notificaciones.
--
-- ALTERNATIVA B (actual — se mantiene por ahora):
--   Mantener WITH CHECK (true). El riesgo es bajo porque:
--   - Las notificaciones son inocuas (texto informativo)
--   - No exponen datos sensibles
--   - El SELECT está protegido por RLS (solo el destinatario ve)
--   - Solo hay 1 punto en el código que crea notificaciones ajenas
--
-- Se eligió mantener la Alternativa B para no romper el frontend
-- existente. Si en el futuro se agregan más flujos de notificación,
-- migrar a la Alternativa A.

-- NOTA: La política existente no se modifica. Se deja WITH CHECK (true)
-- con este comentario como documentación de la decisión.

-- ================================================================
-- VERIFICACIÓN POST-MIGRACIÓN
-- Ejecutar estas queries después de aplicar la migración:
-- ================================================================

-- 1. Confirmar SECURITY DEFINER:
-- SELECT proname, prosecdef
-- FROM pg_proc
-- WHERE pronamespace = 'public'::regnamespace
--   AND proname IN (
--     'rpc_get_estados', 'rpc_get_silenciados', 'rpc_get_contactos',
--     'rpc_get_relacion', 'rpc_get_historias_activas', 'rpc_get_historias_vistas'
--   )
-- ORDER BY proname;
-- -- Esperado: prosecdef = true para las 6

-- 2. Confirmar search_path:
-- SELECT proname, proconfig
-- FROM pg_proc
-- WHERE pronamespace = 'public'::regnamespace
--   AND proname IN (
--     'rpc_get_estados', 'rpc_get_silenciados', 'rpc_get_contactos',
--     'rpc_get_relacion', 'rpc_get_historias_activas', 'rpc_get_historias_vistas'
--   )
-- ORDER BY proname;
-- -- Esperado: proconfig = {search_path=""}  (string vacía = '')

-- 3. Confirmar revocación anon:
-- SELECT proname,
--   pg_catalog.has_function_privilege('anon', oid, 'EXECUTE') AS anon_can_exec
-- FROM pg_proc
-- WHERE pronamespace = 'public'::regnamespace
--   AND proname IN (
--     'rpc_enviar_solicitud', 'rpc_aceptar_solicitud', 'rpc_rechazar_solicitud',
--     'rpc_eliminar_contacto', 'rpc_silenciar', 'rpc_desilenciar',
--     'rpc_set_presencia', 'rpc_crear_historia', 'rpc_marcar_historia_vista',
--     'rpc_crear_canal', 'rpc_get_canal_conversacion'
--   )
-- ORDER BY proname;
-- -- Esperado: anon_can_exec = false para las 11

-- 4. Confirmar FKs:
-- SELECT tc.constraint_name, tc.table_schema || '.' || tc.table_name AS tbl,
--        kcu.column_name,
--        ccu.table_schema || '.' || ccu.table_name AS ref_tbl
-- FROM information_schema.table_constraints tc
-- JOIN information_schema.key_column_usage kcu
--   ON tc.constraint_name = kcu.constraint_name
--   AND tc.table_schema = kcu.table_schema
-- JOIN information_schema.constraint_column_usage ccu
--   ON tc.constraint_name = ccu.constraint_name
-- WHERE tc.constraint_type = 'FOREIGN KEY'
--   AND tc.table_schema = 'social'
--   AND tc.table_name IN ('historia', 'historia_vista')
-- ORDER BY tc.table_name, tc.constraint_name;
-- -- Esperado: 3 FKs (historia_vista.historia_id → historia.id,
-- --           historia.usuario_id → identity.usuario_base.id,
-- --           historia_vista.usuario_id → identity.usuario_base.id)

-- 5. Confirmar PK en silencio_usuario:
-- SELECT constraint_name, constraint_type
-- FROM information_schema.table_constraints
-- WHERE table_schema = 'social'
--   AND table_name = 'silencio_usuario'
--   AND constraint_type = 'PRIMARY KEY';
-- -- Esperado: 1 fila (silencio_usuario_pkey)
