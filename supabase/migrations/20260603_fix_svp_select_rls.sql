-- ================================================================
-- UNICHAT — Fix crítico: RLS de chat.sala_voz_participante
-- Fecha: 2026-06-03
-- Orden: Ejecutar después de 20260603_social_security_fixes.sql
--
-- PROBLEMA: svp_select_auth tenía USING (true), permitiendo que
--           cualquier usuario autenticado viera TODOS los
--           participantes de voz de TODOS los espacios.
--           Al combinarse con Realtime postgres_changes sin
--           filtro, exponía en tiempo real quién entraba/salía
--           de cualquier canal de voz en el sistema.
--
-- SOLUCIÓN: Restringir SELECT a miembros del espacio al que
--           pertenece el canal de voz. La membresía se verifica
--           por dos vías (mismo patrón que rpc_mis_espacios):
--           A) chat.espacio_miembro (membresía directa)
--           B) academic.grupo_miembro → grupo_academico.curso_id
--              → espacio.curso_id (membresía académica)
-- ================================================================

DROP POLICY IF EXISTS "svp_select_auth" ON chat.sala_voz_participante;

CREATE POLICY "svp_select_space_member" ON chat.sala_voz_participante
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM chat.canal c
      JOIN chat.espacio e ON e.id = c.espacio_id
      WHERE c.id = sala_voz_participante.canal_id
        AND (
          -- Vía A: miembro directo del espacio
          EXISTS (
            SELECT 1 FROM chat.espacio_miembro em
            WHERE em.espacio_id = e.id
              AND em.usuario_id = auth.uid()
          )
          OR
          -- Vía B: miembro de grupo académico del curso
          EXISTS (
            SELECT 1
            FROM academic.grupo_miembro gm
            JOIN academic.grupo_academico ga ON ga.id = gm.grupo_id
            WHERE gm.usuario_id = auth.uid()
              AND ga.curso_id = e.curso_id
          )
        )
    )
  );

-- ================================================================
-- VERIFICACIÓN POST-MIGRACIÓN
-- ================================================================

-- 1. Confirmar que svp_select_auth fue eliminada:
-- SELECT policyname FROM pg_policies
-- WHERE schemaname = 'chat' AND tablename = 'sala_voz_participante'
--   AND policyname = 'svp_select_auth';
-- -- Esperado: 0 filas

-- 2. Confirmar que svp_select_space_member existe:
-- SELECT policyname, cmd, qual
-- FROM pg_policies
-- WHERE schemaname = 'chat' AND tablename = 'sala_voz_participante'
--   AND policyname = 'svp_select_space_member';
-- -- Esperado: 1 fila con cmd = 'SELECT'

-- 3. Probar que un miembro de espacio sí ve participantes:
-- SET LOCAL ROLE authenticated;
-- SET LOCAL "request.jwt.claim.sub" TO '<user_id_miembro>';
-- SELECT * FROM chat.sala_voz_participante;
-- -- Esperado: filas donde el usuario es miembro del espacio

-- 4. Probar que un NO miembro no ve nada:
-- SET LOCAL ROLE authenticated;
-- SET LOCAL "request.jwt.claim.sub" TO '<user_id_no_miembro>';
-- SELECT * FROM chat.sala_voz_participante;
-- -- Esperado: 0 filas
