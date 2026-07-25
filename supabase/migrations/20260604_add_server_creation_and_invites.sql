-- ================================================================
-- UNICHAT — Creación de servidores personales + sistema de invitaciones
-- Fecha: 2026-06-04
-- Aplicada via Supabase MCP apply_migration
-- ================================================================

-- 1. Nueva tabla: chat.invitacion_espacio (ya creada en producción)
-- CREATE TABLE chat.invitacion_espacio (...)

-- 2. RPCs: rpc_crear_espacio, rpc_unirse_espacio, rpc_get_invitacion_espacio,
--    rpc_crear_invitacion_espacio, rpc_list_invitaciones_espacio
--    (ya creados en producción via MCP)

-- 3. Políticas RLS: inv_select_members, inv_insert_admin, inv_update_admin, inv_delete_admin
--    (ya aplicadas en producción)
