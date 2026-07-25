/**
 * Formato relativo en español (es-PE).
 * "hace 30 s", "hace 5 min", "ayer", "12 abr".
 */
export function relativeTime(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  const diff = (Date.now() - date.getTime()) / 1000;
  if (diff < 5) return 'ahora';
  if (diff < 60) return `hace ${Math.floor(diff)} s`;
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86_400) return `hace ${Math.floor(diff / 3600)} h`;
  if (diff < 86_400 * 2) return 'ayer';
  if (diff < 86_400 * 7) return `${Math.floor(diff / 86_400)} d`;
  return date.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
}

export function timeOfDay(input: string | Date): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
}

export function dayLabel(input: string | Date): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  const today = new Date();
  const yest = new Date(today.getTime() - 86_400_000);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(d, today)) return 'Hoy';
  if (sameDay(d, yest)) return 'Ayer';
  return d.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
}
