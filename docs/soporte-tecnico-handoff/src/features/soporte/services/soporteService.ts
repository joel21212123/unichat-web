import { supabase, db } from '../../../shared/lib/supabase';
import type { TicketAdmin, TicketCategoria, TipoSolicitud } from '../../admin-institucional/types';
import { enrichTickets } from '../../admin-institucional/services/adminService';

// ============================================================
// Usuario final: crear y ver sus propios casos
// ============================================================

// Crea un ticket de soporte general o una solicitud de cuenta (vía RPC:
// crea el ticket + la conversación de chat + la membresía, todo atómico).
export async function crearCasoSoporte(
  asunto: string,
  descripcion: string,
  categoria: TicketCategoria = 'general',
  tipoSolicitud?: TipoSolicitud,
): Promise<{ ticketId: string; conversacionId: string }> {
  const { data, error } = await supabase.rpc('crear_caso_soporte' as any, { // eslint-disable-line @typescript-eslint/no-explicit-any
    p_asunto: asunto, p_descripcion: descripcion, p_categoria: categoria, p_tipo_solicitud: tipoSolicitud ?? null,
  } as any); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (error) throw new Error(error.message);
  const result = data as { ok: boolean; error?: string; ticket_id: string; conversacion_id: string };
  if (!result?.ok) throw new Error(result?.error ?? 'No se pudo crear el caso');
  return { ticketId: result.ticket_id, conversacionId: result.conversacion_id };
}

// Casos propios del usuario: tickets generales (tipo_solicitud null) o solicitudes de cuenta
export async function getMisCasos(usuarioId: string, tipo: 'ticket' | 'solicitud'): Promise<TicketAdmin[]> {
  let q = db('ops').from('ticket_soporte')
    .select('*')
    .eq('usuario_id', usuarioId)
    .eq('via_soporte', true)
    .order('created_at', { ascending: false });
  q = tipo === 'ticket' ? q.is('tipo_solicitud', null) : q.not('tipo_solicitud', 'is', null);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as TicketAdmin[];
}

// ============================================================
// Bandejas de Soporte Técnico
// ============================================================

// Tickets generales (no resueltos), visibles para todos los agentes
export async function getInboxTickets(): Promise<TicketAdmin[]> {
  const { data } = await db('ops').from('ticket_soporte')
    .select('*')
    .eq('via_soporte', true)
    .is('tipo_solicitud', null)
    .neq('estado_soporte', 'resuelto')
    .order('created_at', { ascending: false });
  return enrichTickets((data ?? []) as any[]); // eslint-disable-line @typescript-eslint/no-explicit-any
}

// Solicitudes de cuenta (no resueltas ni derivadas aún), visibles para todos los agentes
export async function getInboxSolicitudes(): Promise<TicketAdmin[]> {
  const { data } = await db('ops').from('ticket_soporte')
    .select('*')
    .eq('via_soporte', true)
    .not('tipo_solicitud', 'is', null)
    .neq('estado_soporte', 'resuelto')
    .order('created_at', { ascending: false });
  return enrichTickets((data ?? []) as any[]); // eslint-disable-line @typescript-eslint/no-explicit-any
}

// Historial de casos resueltos (tickets + solicitudes)
export async function getHistorial(): Promise<TicketAdmin[]> {
  const { data } = await db('ops').from('ticket_soporte')
    .select('*')
    .eq('via_soporte', true)
    .eq('estado_soporte', 'resuelto')
    .order('resuelto_at', { ascending: false })
    .limit(200);
  return enrichTickets((data ?? []) as any[]); // eslint-disable-line @typescript-eslint/no-explicit-any
}

export async function getSoporteStats(): Promise<{ noLeido: number; leido: number; resueltoHoy: number; total: number }> {
  const { data } = await db('ops').from('ticket_soporte')
    .select('estado_soporte, resuelto_at')
    .eq('via_soporte', true);
  const rows = (data ?? []) as { estado_soporte: string | null; resuelto_at: string | null }[];
  const hoy = new Date().toDateString();
  let noLeido = 0, leido = 0, resueltoHoy = 0;
  for (const r of rows) {
    if (r.estado_soporte === 'no_leido') noLeido++;
    else if (r.estado_soporte === 'leido') leido++;
    if (r.estado_soporte === 'resuelto' && r.resuelto_at && new Date(r.resuelto_at).toDateString() === hoy) resueltoHoy++;
  }
  return { noLeido, leido, resueltoHoy, total: rows.length };
}

// Agentes de soporte disponibles (para reasignar)
export async function getAgentesSoporte(): Promise<{ id: string; nombre: string }[]> {
  const { data } = await db('identity').from('usuario_base')
    .select('id, nombre')
    .eq('rol', 'Soporte')
    .order('nombre', { ascending: true });
  return (data ?? []) as { id: string; nombre: string }[];
}

// ============================================================
// Acciones (RPCs SECURITY DEFINER)
// ============================================================

interface RpcResult { ok: boolean; error?: string; [k: string]: unknown }

async function callRpc(fn: string, args: Record<string, unknown>): Promise<RpcResult> {
  const { data, error } = await supabase.rpc(fn as any, args as any); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (error) throw new Error(error.message);
  const result = data as RpcResult;
  if (!result?.ok) throw new Error(result?.error ?? 'La operación no se pudo completar');
  return result;
}

export function marcarLeido(ticketId: string) {
  return callRpc('soporte_marcar_leido', { p_ticket_id: ticketId });
}

export function reasignar(ticketId: string, nuevoAgenteId: string) {
  return callRpc('soporte_reasignar', { p_ticket_id: ticketId, p_nuevo_agente_id: nuevoAgenteId });
}

export function cerrarTicket(ticketId: string, motivo?: string) {
  return callRpc('soporte_cerrar_ticket', { p_ticket_id: ticketId, p_motivo: motivo ?? null });
}

export function resolverSolicitud(ticketId: string, decision: 'aprobar' | 'rechazar', comentario?: string) {
  return callRpc('soporte_resolver_solicitud', { p_ticket_id: ticketId, p_decision: decision, p_comentario: comentario ?? null });
}
