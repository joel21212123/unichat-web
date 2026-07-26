-- Rol "Soporte Técnico": jobs programados (pg_cron)
CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.schedule(
  'soporte-auto-cerrar-tickets',
  '0 * * * *',
  $$SELECT ops.soporte_auto_cerrar_inactivos();$$
);

SELECT cron.schedule(
  'soporte-derivar-eliminaciones-vencidas',
  '0 3 * * *',
  $$SELECT ops.cron_derivar_eliminaciones_vencidas();$$
);
