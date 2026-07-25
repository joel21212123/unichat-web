import { supabase, db, realtimeChannel } from '../../shared/lib/supabase';


// ─── Tipos ─────────────────────────────────────────────────────────────────

export type EstadoPresencia = 'online' | 'away' | 'busy' | 'offline';
export type EstadoRelacion  =
  | 'aceptado'
  | 'pendiente_enviada'
  | 'pendiente_recibida'
  | null;

export interface ContactUser {
  id: string;
  nombre: string;
  handle: string | null;
  avatarUrl: string | null;
  rol: string;
  presencia: EstadoPresencia;
  lastSeenAt: string | null;
  relacion: EstadoRelacion;
  /** solicitanteId original — necesario para aceptar/rechazar */
  solicitanteId: string | null;
  silenciado: boolean;
}

// ─── Helpers internos ──────────────────────────────────────────────────────

/**
 * Construye un mapa userId → datos de perfil + presencia.
 * Usa RPCs para evitar el 406 del schema social en PostgREST.
 */
async function buildUserMap(
  ids: string[],
  myId: string,
  silenciadosSet?: Set<string>,
): Promise<Map<string, Omit<ContactUser, 'relacion' | 'solicitanteId'>>> {
  if (!ids.length) return new Map();

  const [{ data: bases }, { data: perfiles }, { data: estados }] = await Promise.all([
    db('identity').from('usuario_base').select('id, nombre, rol').in('id', ids),
    db('identity').from('perfil_usuario').select('user_id, handle, avatar_url').in('user_id', ids),
    // RPC en schema public — evita 406 sobre social.estado_usuario
    supabase.rpc('rpc_get_estados', { p_user_ids: ids }),
  ]);

  if (!silenciadosSet) {
    // RPC en schema public — evita 406 sobre social.silencio_usuario
    const { data: sil } = await supabase.rpc('rpc_get_silenciados', { p_user_id: myId });
    silenciadosSet = new Set((sil ?? []).map((r: any) => r.target_user_id as string));
  }

  const perfilMap = new Map<string, any>((perfiles ?? []).map((p: any) => [p.user_id as string, p]));
  const estadoMap = new Map<string, any>((estados ?? []).map((e: any) => [e.user_id as string, e]));

  const out = new Map<string, Omit<ContactUser, 'relacion' | 'solicitanteId'>>();
  for (const b of (bases ?? []) as any[]) {
    const p = perfilMap.get(b.id);
    const e = estadoMap.get(b.id);
    out.set(b.id, {
      id:         b.id,
      nombre:     b.nombre,
      handle:     p?.handle ?? null,
      avatarUrl:  p?.avatar_url ?? null,
      rol:        b.rol ?? 'Alumno',
      presencia:  (e?.estado ?? 'offline') as EstadoPresencia,
      lastSeenAt: e?.last_seen_at ?? null,
      silenciado: silenciadosSet!.has(b.id),
    });
  }
  return out;
}

// ─── Queries principales ───────────────────────────────────────────────────

/** Todos los contactos (aceptados + pendientes) del usuario actual. */
export async function fetchContacts(myId: string): Promise<ContactUser[]> {
  // RPC en schema public — evita 406 sobre social.contacto
  const { data: rows, error } = await supabase
    .rpc('rpc_get_contactos', { p_user_id: myId });

  if (error) throw error;
  if (!rows?.length) return [];

  const entries = (rows as any[]).map((c) => ({
    otherId:       c.solicitante_id === myId ? c.receptor_id : c.solicitante_id,
    estado:        c.estado as string,
    solicitanteId: c.solicitante_id as string,
  }));

  const { data: sil } = await supabase.rpc('rpc_get_silenciados', { p_user_id: myId });
  const silSet = new Set<string>((sil ?? []).map((r: any) => r.target_user_id as string));

  const userMap = await buildUserMap(entries.map((e) => e.otherId), myId, silSet);

  return entries.map(({ otherId, estado, solicitanteId }) => {
    const base = userMap.get(otherId);
    if (!base) return null;

    let relacion: EstadoRelacion;
    if (estado === 'aceptado') {
      relacion = 'aceptado';
    } else if (solicitanteId === myId) {
      relacion = 'pendiente_enviada';
    } else {
      relacion = 'pendiente_recibida';
    }

    return { ...base, relacion, solicitanteId };
  }).filter(Boolean) as ContactUser[];
}

/** Busca usuarios por nombre o handle (excluye al propio usuario). */
export async function searchUsers(q: string, myId: string): Promise<ContactUser[]> {
  const term = q.trim();
  if (!term) return [];

  // Escapar wildcards de SQL LIKE para prevenir pattern injection
  const safe = term.replace(/[%_\\]/g, '\\$&');

  const { data: bases } = await db('identity')
    .from('usuario_base')
    .select('id, nombre, rol')
    .ilike('nombre', `%${safe}%`)
    .neq('id', myId)
    .limit(20);

  const { data: byHandle } = await db('identity')
    .from('perfil_usuario')
    .select('user_id')
    .ilike('handle', `%${safe}%`)
    .neq('user_id', myId)
    .limit(20);

  const allIds = [
    ...new Set([
      ...(bases ?? []).map((b: any) => b.id),
      ...(byHandle ?? []).map((p: any) => p.user_id),
    ]),
  ];
  if (!allIds.length) return [];

  // RPC — evita 406 sobre social.contacto
  const { data: contactos } = await supabase
    .rpc('rpc_get_contactos', { p_user_id: myId });

  const relacionMap = new Map<string, { relacion: EstadoRelacion; solicitanteId: string | null }>();
  for (const c of (contactos ?? []) as any[]) {
    const otherId = c.solicitante_id === myId ? c.receptor_id : c.solicitante_id;
    let relacion: EstadoRelacion;
    if (c.estado === 'aceptado')        relacion = 'aceptado';
    else if (c.solicitante_id === myId) relacion = 'pendiente_enviada';
    else                                relacion = 'pendiente_recibida';
    relacionMap.set(otherId, { relacion, solicitanteId: c.solicitante_id });
  }

  const userMap = await buildUserMap(allIds, myId);

  return allIds
    .map((id) => {
      const base = userMap.get(id);
      if (!base) return null;
      const rel = relacionMap.get(id) ?? { relacion: null, solicitanteId: null };
      return { ...base, ...rel };
    })
    .filter(Boolean) as ContactUser[];
}

// ─── Acciones sociales ─────────────────────────────────────────────────────

export async function sendRequest(
  myId: string,
  targetId: string,
  senderName?: string,
): Promise<void> {
  // RPC — evita 406 sobre social.contacto
  const { error } = await supabase
    .rpc('rpc_enviar_solicitud', { p_solicitante: myId, p_receptor: targetId });
  if (error) throw new Error(error.message);

  // Notificación in-app para el receptor
  await db('identity').from('notificacion').insert({
    usuario_id:   targetId,
    tipo:         'sistema',
    titulo:       'Nueva solicitud de contacto',
    cuerpo:       senderName
      ? `${senderName} quiere agregarte como contacto`
      : 'Alguien quiere agregarte como contacto',
    leida:        false,
    entidad_tipo: 'contacto',
    entidad_id:   myId,
  }).catch(() => { /* ignorar si RLS bloquea */ });
}

export async function acceptRequest(myId: string, solicitanteId: string): Promise<void> {
  const { error } = await supabase
    .rpc('rpc_aceptar_solicitud', { p_solicitante: solicitanteId, p_receptor: myId });
  if (error) throw new Error(error.message);
}

export async function rejectRequest(myId: string, solicitanteId: string): Promise<void> {
  const { error } = await supabase
    .rpc('rpc_rechazar_solicitud', { p_solicitante: solicitanteId, p_receptor: myId });
  if (error) throw new Error(error.message);
}

export async function removeContact(myId: string, otherId: string): Promise<void> {
  await supabase.rpc('rpc_eliminar_contacto', { p_user1: myId, p_user2: otherId });
}

export async function silenceUser(myId: string, targetId: string): Promise<void> {
  await supabase.rpc('rpc_silenciar', { p_user_id: myId, p_target_id: targetId });
}

export async function unsilenceUser(myId: string, targetId: string): Promise<void> {
  await supabase.rpc('rpc_desilenciar', { p_user_id: myId, p_target_id: targetId });
}

// ─── Relación puntual entre dos usuarios ──────────────────────────────────

/** Devuelve el estado de la relación entre `myId` y `targetId`. */
export async function fetchRelacion(
  myId: string,
  targetId: string,
): Promise<{ relacion: EstadoRelacion; solicitanteId: string | null }> {
  const { data } = await supabase
    .rpc('rpc_get_relacion', { p_my_id: myId, p_other_id: targetId });

  if (!data?.length) return { relacion: null, solicitanteId: null };

  const c = data[0] as { solicitante_id: string; receptor_id: string; estado: string };
  let relacion: EstadoRelacion;
  if (c.estado === 'aceptado') {
    relacion = 'aceptado';
  } else if (c.solicitante_id === myId) {
    relacion = 'pendiente_enviada';
  } else {
    relacion = 'pendiente_recibida';
  }
  return { relacion, solicitanteId: c.solicitante_id };
}

// ─── Presencia propia ──────────────────────────────────────────────────────

export async function setMyPresence(myId: string, estado: EstadoPresencia): Promise<void> {
  await supabase.rpc('rpc_set_presencia', { p_user_id: myId, p_estado: estado });
}

// ─── Crear / encontrar DM ─────────────────────────────────────────────────

/**
 * Busca una conversación privada existente entre dos usuarios,
 * o crea una nueva si no existe. Devuelve el conversacion_id.
 */
export async function findOrCreateDm(myId: string, otherId: string): Promise<string> {
  const { data, error } = await (supabase.rpc as any)('rpc_crear_dm', {
    p_user_id: myId,
    p_other_id: otherId,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error('No se pudo crear la conversación.');
  return data as string;
}

// ─── Realtime: presencia de contactos ──────────────────────────────────────

/**
 * Suscripción global a cambios en `social.estado_usuario`.
 * Realtime usa WebSocket directo — no depende de PostgREST schema exposure.
 *
 * ⚠️  PRIVACIDAD: Esta suscripción escucha TODOS los cambios en
 * social.estado_usuario (event: '*', sin filtro de columna en Realtime).
 * Aunque el frontend filtra en JS para solo actualizar contactos conocidos,
 * el payload del WebSocket contiene user_id, estado y last_seen_at de
 * CUALQUIER usuario que cambie su presencia.
 *
 * Esto es aceptable en un entorno universitario con población acotada,
 * pero NO es adecuado para apps públicas de gran escala.
 *
 * Path forward recomendado:
 *   1. Migrar a Supabase Presence (Broadcast/Presence) — los estados
 *      son efímeros y no necesitan persistencia en BD.
 *   2. O bien, usar un Realtime filter con la lista de contactos:
 *      filter: `user_id=eq.${contact1},user_id=eq.${contact2},...`
 *      (viable mientras la lista de contactos sea < 100).
 *   3. O bien, usar canales individuales por usuario
 *      (realtimeChannel(`presence:${myId}`) con filter específico).
 */
export function subscribeToPresence(
  onUpdate: (userId: string, estado: EstadoPresencia, lastSeenAt: string | null) => void,
): () => void {
  const ch = realtimeChannel('presence:estado_usuario')
    .on(
      'postgres_changes',
      { event: '*', schema: 'social', table: 'estado_usuario' },
      (payload) => {
        const row = (payload.new ?? {}) as Record<string, any>;
        if (row.user_id) {
          onUpdate(
            row.user_id as string,
            (row.estado ?? 'offline') as EstadoPresencia,
            (row.last_seen_at as string | null) ?? null,
          );
        }
      },
    )
    .subscribe();
  return () => { supabase.removeChannel(ch); };
}

// ─── Realtime: solicitudes de contacto ────────────────────────────────────

/**
 * Suscripción a cambios en `social.contacto`.
 * Realtime usa WebSocket directo — no depende de PostgREST schema exposure.
 */
export function subscribeToContactChanges(
  myId: string,
  onChange: () => void,
): () => void {
  const ch = realtimeChannel(`contacts:${myId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'social', table: 'contacto' },
      (payload) => {
        const row = (payload.new ?? payload.old ?? {}) as Record<string, unknown>;
        if (row.receptor_id === myId || row.solicitante_id === myId) {
          onChange();
        }
      },
    )
    .subscribe();
  return () => { supabase.removeChannel(ch); };
}
