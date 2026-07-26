-- Rol "Soporte Técnico": esquema base
-- Extiende ops.ticket_soporte (reutilizado para tickets y solicitudes vía soporte)
-- y agrega 'soporte' como tipo de conversación de chat.

-- 1. Nuevas columnas en ops.ticket_soporte
ALTER TABLE ops.ticket_soporte
  ADD COLUMN IF NOT EXISTS estado_soporte TEXT
    CHECK (estado_soporte IN ('no_leido', 'leido', 'resuelto')),
  ADD COLUMN IF NOT EXISTS via_soporte BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS codigo_seguimiento CHAR(7) UNIQUE,
  ADD COLUMN IF NOT EXISTS reasignado_de UUID REFERENCES identity.usuario_base(id),
  ADD COLUMN IF NOT EXISTS leido_en TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ultima_actividad_usuario_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS derivado_admin_uni BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS derivado_admin_uni_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS eliminacion_ejecuta_en TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS conversacion_id UUID REFERENCES chat.conversacion(id);

COMMENT ON COLUMN ops.ticket_soporte.estado_soporte IS 'Estado de 3 valores del flujo nuevo de Soporte Técnico (no_leido/leido/resuelto), independiente de la columna legacy estado usada por la escalación uni->super directa del usuario.';
COMMENT ON COLUMN ops.ticket_soporte.via_soporte IS 'true si el caso fue creado por el flujo del módulo de Soporte Técnico.';
COMMENT ON COLUMN ops.ticket_soporte.codigo_seguimiento IS 'Código único de 7 caracteres (A-Z0-9) generado al primer "leído" por soporte.';
COMMENT ON COLUMN ops.ticket_soporte.ultima_actividad_usuario_at IS 'Se actualiza solo cuando el usuario final escribe en el chat; usada por el auto-cierre a 3 días de inactividad.';
COMMENT ON COLUMN ops.ticket_soporte.eliminacion_ejecuta_en IS 'Fecha en que vence el periodo de espera de 30 días para una solicitud de eliminación aprobada por soporte; se limpia a NULL al ejecutarse o rechazarse.';

-- 2. Índices
CREATE INDEX IF NOT EXISTS idx_ticket_soporte_estado_soporte ON ops.ticket_soporte (estado_soporte, via_soporte) WHERE via_soporte;
CREATE INDEX IF NOT EXISTS idx_ticket_soporte_asignado_a ON ops.ticket_soporte (asignado_a);
CREATE INDEX IF NOT EXISTS idx_ticket_soporte_eliminacion_ejecuta_en ON ops.ticket_soporte (eliminacion_ejecuta_en) WHERE eliminacion_ejecuta_en IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ticket_soporte_actividad_usuario ON ops.ticket_soporte (ultima_actividad_usuario_at) WHERE via_soporte AND tipo_solicitud IS NULL;
CREATE INDEX IF NOT EXISTS idx_ticket_soporte_conversacion_id ON ops.ticket_soporte (conversacion_id);
CREATE INDEX IF NOT EXISTS idx_ticket_soporte_derivado_admin_uni ON ops.ticket_soporte (derivado_admin_uni) WHERE derivado_admin_uni;

-- 3. chat.conversacion: agregar 'soporte' como tipo válido
ALTER TABLE chat.conversacion DROP CONSTRAINT conversacion_tipo_check;
ALTER TABLE chat.conversacion ADD CONSTRAINT conversacion_tipo_check
  CHECK (tipo = ANY (ARRAY['grupal'::text, 'privada'::text, 'institucional'::text, 'canal'::text, 'canal_personal'::text, 'soporte'::text]));

-- 4. Helper function análoga a identity.is_admin(), para el rol Soporte
CREATE OR REPLACE FUNCTION identity.is_soporte()
 RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'identity', 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM identity.usuario_base
    WHERE id = auth.uid() AND rol = 'Soporte'
  );
$$;
