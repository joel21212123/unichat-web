-- ── H3: Recrear 5 vistas como security_invoker = true ─────────────────────
-- Las vistas estaban como SECURITY DEFINER (default), ejecutándose con
-- permisos de postgres e ignorando RLS. Con security_invoker = true,
-- respetan las políticas RLS del usuario que consulta.

-- 1. chat.v_mis_conversaciones
DROP VIEW IF EXISTS chat.v_mis_conversaciones;
CREATE VIEW chat.v_mis_conversaciones WITH (security_invoker = true) AS
 SELECT id, titulo, tipo, curso_id, grupo_id, created_at,
    (SELECT m.created_at FROM chat.mensaje m
     WHERE m.conversacion_id = c.id AND m.eliminado_at IS NULL
     ORDER BY m.created_at DESC LIMIT 1) AS last_message_at,
    (SELECT (m.metadata_json ->> 'text'::text) FROM chat.mensaje m
     WHERE m.conversacion_id = c.id AND m.eliminado_at IS NULL
     ORDER BY m.created_at DESC LIMIT 1) AS last_message_text
 FROM chat.conversacion c
 WHERE id IN (SELECT cm.conversacion_id FROM chat.conversacion_miembro cm WHERE cm.usuario_id = auth.uid());

-- 2. chat.v_sala_voz_activa
DROP VIEW IF EXISTS chat.v_sala_voz_activa;
CREATE VIEW chat.v_sala_voz_activa WITH (security_invoker = true) AS
 SELECT svp.canal_id, ca.nombre AS canal_nombre, ca.espacio_id,
    svp.usuario_id, u.nombre AS usuario_nombre, pu.handle AS usuario_handle,
    pu.avatar_url, svp.muted, svp.deafened, svp.joined_at
 FROM chat.sala_voz_participante svp
   JOIN chat.canal ca ON ca.id = svp.canal_id
   JOIN identity.usuario_base u ON u.id = svp.usuario_id
   LEFT JOIN identity.perfil_usuario pu ON pu.user_id = svp.usuario_id;

-- 3. chat.v_conversaciones_resumen
DROP VIEW IF EXISTS chat.v_conversaciones_resumen;
CREATE VIEW chat.v_conversaciones_resumen WITH (security_invoker = true) AS
 SELECT id, titulo, tipo, created_at,
    (SELECT max(m.created_at) FROM chat.mensaje m WHERE m.conversacion_id = c.id) AS ultima_actividad,
    (SELECT count(*) FROM chat.mensaje m WHERE m.conversacion_id = c.id AND m.eliminado_at IS NULL) AS total_mensajes
 FROM chat.conversacion c;

-- 4. chat.v_espacios_academicos
DROP VIEW IF EXISTS chat.v_espacios_academicos;
CREATE VIEW chat.v_espacios_academicos WITH (security_invoker = true) AS
 SELECT e.id, e.nombre, e.descripcion, e.icono_texto, e.color_hex,
    e.curso_id, cu.nombre AS curso_nombre, ca.nombre AS carrera_nombre,
    ci.nombre AS ciclo_nombre, cu.docente_id, e.activo, e.created_at
 FROM chat.espacio e
   LEFT JOIN academic.curso cu ON cu.id = e.curso_id
   LEFT JOIN academic.carrera ca ON ca.id = cu.carrera_id
   LEFT JOIN academic.ciclo ci ON ci.id = cu.ciclo_id
 WHERE e.tipo = 'academico'::text;

-- 5. social.v_preferencias_resumen
DROP VIEW IF EXISTS social.v_preferencias_resumen;
CREATE VIEW social.v_preferencias_resumen WITH (security_invoker = true) AS
 SELECT pu.user_id, pu.tema, pu.color_primario, pu.color_acento,
    pu.fuente_px, pu.modo_compacto, pu.previsualizar_adjuntos,
    pu.idioma, pu.notificaciones_activas, pu.sonido_notificacion,
    (kv.valor ->> 'sidebarWidth'::text) AS sidebar_width
 FROM security.preferencias_usuario pu
   LEFT JOIN security.preferencias_kv kv ON kv.user_id = pu.user_id AND kv.clave = 'ui.sidebar'::text;
