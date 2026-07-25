import { supabase, db, realtimeChannel } from '../../shared/lib/supabase';

export interface Notificacion {
  id: string;
  usuario_id: string;
  tipo: 'mensaje' | 'anuncio' | 'sistema';
  titulo: string;
  cuerpo: string | null;
  leida: boolean;
  entidad_tipo: string | null;
  entidad_id: string | null;
  created_at: string;
}


export async function listNotifications(limit = 30): Promise<Notificacion[]> {
  const { data, error } = await db('identity')
    .from('notificacion')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as Notificacion[];
}

export async function markAsRead(id: string): Promise<void> {
  await db('identity').from('notificacion').update({ leida: true }).eq('id', id);
}

export async function markAllAsRead(usuarioId: string): Promise<void> {
  await db('identity')
    .from('notificacion')
    .update({ leida: true })
    .eq('usuario_id', usuarioId)
    .eq('leida', false);
}

export function subscribeToNotifications(
  usuarioId: string,
  onNew: (n: Notificacion) => void,
): () => void {
  const channel = realtimeChannel(`notif:${usuarioId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'identity',
        table: 'notificacion',
        filter: `usuario_id=eq.${usuarioId}`,
      },
      (payload) => onNew(payload.new as Notificacion),
    )
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}
