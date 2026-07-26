-- Rol "Soporte Técnico": permitir el valor 'Soporte' en identity.usuario_base.rol
-- (constraint no detectado en la exploración inicial; sin este fix no se puede
--  asignar el rol Soporte a ningún usuario).
ALTER TABLE identity.usuario_base DROP CONSTRAINT usuario_base_rol_check;
ALTER TABLE identity.usuario_base ADD CONSTRAINT usuario_base_rol_check
  CHECK (rol = ANY (ARRAY['Alumno'::text, 'Docente'::text, 'Administrador'::text, 'Soporte'::text]));
