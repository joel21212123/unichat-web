import { supabase, db } from '../../shared/lib/supabase';

// ─── Tipos ─────────────────────────────────────────────────────────────────

export interface PersonalChannel {
  id: string;
  titulo: string;
  inviteCode: string;
  inviteActivo: boolean;
  creadoPor: string;
  createdAt: string;
}

export interface ChannelPreview {
  id: string;
  titulo: string;
  creadoPor: string;
  creatorName: string;
  memberCount: number;
}

export interface ChannelMember {
  id: string;
  nombre: string;
  handle: string | null;
  avatarUrl: string | null;
  joinedAt: string;
  isCreator: boolean;
}

export interface ChannelInfo {
  titulo: string;
  inviteCode: string;
  inviteActivo: boolean;
  creadoPor: string;
  memberCount: number;
}

// ─── Helpers ───────────────────────────────────────────────────────────────

/** Genera un código de invitación criptográficamente seguro de 8 caracteres. */
function randomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const arr = new Uint8Array(8);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => chars[b % chars.length]).join('');
}

/** Construye el URL de invitación completo. */
export function buildInviteUrl(code: string): string {
  return `${window.location.origin}/app/join/${code}`;
}

// ─── Creación ──────────────────────────────────────────────────────────────

/**
 * Crea un canal personal y agrega al creador como primer miembro.
 * Reintenta hasta 5 veces si hay colisión de código (probabilidad ínfima).
 */
export async function createPersonalChannel(
  userId: string,
  titulo: string,
): Promise<PersonalChannel> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const inviteCode = randomCode();

    const { data, error } = await db('chat')
      .from('conversacion')
      .insert({
        titulo: titulo.trim(),
        tipo: 'canal_personal',
        creado_por: userId,
        invite_code: inviteCode,
        invite_activo: true,
      })
      .select('id, titulo, invite_code, invite_activo, creado_por, created_at')
      .single();

    if (error) {
      if (error.code === '23505') continue; // colisión — reintentar
      throw new Error(error.message);
    }

    const row = data as any;

    // Agregar al creador como miembro
    const { error: memberError } = await db('chat').from('conversacion_miembro').insert({
      conversacion_id: row.id,
      usuario_id: userId,
    });
    if (memberError) throw new Error(memberError.message);

    return {
      id:          row.id,
      titulo:      row.titulo,
      inviteCode:  row.invite_code,
      inviteActivo: row.invite_activo,
      creadoPor:   row.creado_por,
      createdAt:   row.created_at,
    };
  }
  throw new Error('No se pudo generar un código de invitación único.');
}

// ─── Invite / join ─────────────────────────────────────────────────────────

/**
 * Busca un canal por su código de invitación (para la página de unirse).
 * Devuelve null si no existe o si el invite está desactivado.
 */
export async function getChannelByInviteCode(code: string): Promise<ChannelPreview | null> {
  const { data: conv } = await db('chat')
    .from('conversacion')
    .select('id, titulo, creado_por, invite_activo')
    .eq('invite_code', code)
    .eq('tipo', 'canal_personal')
    .maybeSingle();

  if (!conv) return null;
  const row = conv as any;
  if (!row.invite_activo) return null;

  const [{ count }, { data: creator }] = await Promise.all([
    db('chat')
      .from('conversacion_miembro')
      .select('*', { count: 'exact', head: true })
      .eq('conversacion_id', row.id),
    db('identity')
      .from('usuario_base')
      .select('nombre')
      .eq('id', row.creado_por)
      .maybeSingle(),
  ]);

  return {
    id:          row.id,
    titulo:      row.titulo,
    creadoPor:   row.creado_por,
    creatorName: (creator as any)?.nombre ?? 'Usuario',
    memberCount: (count as number) ?? 0,
  };
}

/**
 * Une al usuario a un canal (idempotente — no falla si ya es miembro).
 * Devuelve el conversacion_id para la redirección.
 */
export async function joinChannel(userId: string, conversacionId: string): Promise<string> {
  const { data: existing } = await db('chat')
    .from('conversacion_miembro')
    .select('conversacion_id')
    .eq('conversacion_id', conversacionId)
    .eq('usuario_id', userId)
    .maybeSingle();

  if (!existing) {
    const { error } = await db('chat').from('conversacion_miembro').insert({
      conversacion_id: conversacionId,
      usuario_id: userId,
    });
    if (error) throw new Error(error.message);
  }

  return conversacionId;
}

// ─── Gestión del canal ─────────────────────────────────────────────────────

/** Información del canal para el header de chat y el modal de ajustes. */
export async function getChannelInfo(conversacionId: string): Promise<ChannelInfo | null> {
  const [{ data: conv }, { count }] = await Promise.all([
    db('chat')
      .from('conversacion')
      .select('titulo, invite_code, invite_activo, creado_por')
      .eq('id', conversacionId)
      .eq('tipo', 'canal_personal')
      .maybeSingle(),
    db('chat')
      .from('conversacion_miembro')
      .select('*', { count: 'exact', head: true })
      .eq('conversacion_id', conversacionId),
  ]);

  if (!conv) return null;
  const row = conv as any;

  return {
    titulo:       row.titulo,
    inviteCode:   row.invite_code,
    inviteActivo: row.invite_activo,
    creadoPor:    row.creado_por,
    memberCount:  (count as number) ?? 0,
  };
}

/** Lista de miembros del canal con datos de perfil. */
export async function listChannelMembers(
  conversacionId: string,
  creadoPor: string,
): Promise<ChannelMember[]> {
  const { data: members } = await db('chat')
    .from('conversacion_miembro')
    .select('usuario_id, joined_at')
    .eq('conversacion_id', conversacionId)
    .order('joined_at', { ascending: true });

  if (!members?.length) return [];

  const ids = (members as any[]).map((m) => m.usuario_id as string);

  const [{ data: bases }, { data: perfiles }] = await Promise.all([
    db('identity').from('usuario_base').select('id, nombre').in('id', ids),
    db('identity').from('perfil_usuario').select('user_id, handle, avatar_url').in('user_id', ids),
  ]);

  const baseMap   = new Map((bases   ?? []).map((b: any) => [b.id       as string, b]));
  const perfilMap = new Map((perfiles ?? []).map((p: any) => [p.user_id as string, p]));

  return (members as any[]).map((m) => {
    const base   = baseMap.get(m.usuario_id)   as any;
    const perfil = perfilMap.get(m.usuario_id) as any;
    return {
      id:        m.usuario_id,
      nombre:    base?.nombre      ?? 'Usuario',
      handle:    perfil?.handle    ?? null,
      avatarUrl: perfil?.avatar_url ?? null,
      joinedAt:  m.joined_at,
      isCreator: m.usuario_id === creadoPor,
    };
  });
}

/** Expulsa a un miembro del canal. */
export async function kickMember(
  conversacionId: string,
  targetUserId: string,
): Promise<void> {
  const { error } = await db('chat')
    .from('conversacion_miembro')
    .delete()
    .eq('conversacion_id', conversacionId)
    .eq('usuario_id', targetUserId);
  if (error) throw new Error(error.message);
}

/** El usuario sale voluntariamente del canal. */
export async function leaveChannel(userId: string, conversacionId: string): Promise<void> {
  const { error } = await db('chat')
    .from('conversacion_miembro')
    .delete()
    .eq('conversacion_id', conversacionId)
    .eq('usuario_id', userId);
  if (error) throw new Error(error.message);
}

/** Actualiza el nombre de un canal personal (solo el creador). */
export async function updateChannelTitle(
  conversacionId: string,
  titulo: string,
): Promise<void> {
  const cleanTitle = titulo.trim();
  if (!cleanTitle) throw new Error('El nombre del canal no puede estar vacío.');

  const { error } = await db('chat')
    .from('conversacion')
    .update({ titulo: cleanTitle })
    .eq('id', conversacionId)
    .eq('tipo', 'canal_personal');
  if (error) throw new Error(error.message);
}

/** Elimina el canal y todos sus miembros (solo el creador). */
export async function deleteChannel(conversacionId: string): Promise<void> {
  // Las relaciones dependientes se eliminan mediante sus FK ON DELETE CASCADE.
  const { error } = await db('chat').from('conversacion')
    .delete()
    .eq('id', conversacionId)
    .eq('tipo', 'canal_personal');
  if (error) throw new Error(error.message);
}

/** Regenera el código de invitación (invalida el anterior). */
export async function regenerateInviteCode(conversacionId: string): Promise<string> {
  const newCode = randomCode();
  const { error } = await db('chat')
    .from('conversacion')
    .update({ invite_code: newCode })
    .eq('id', conversacionId)
    .eq('tipo', 'canal_personal');
  if (error) throw new Error(error.message);
  return newCode;
}

/** Activa o desactiva el link de invitación sin eliminar el código. */
export async function setInviteActivo(
  conversacionId: string,
  activo: boolean,
): Promise<void> {
  const { error } = await db('chat')
    .from('conversacion')
    .update({ invite_activo: activo })
    .eq('id', conversacionId)
    .eq('tipo', 'canal_personal');
  if (error) throw new Error(error.message);
}

// ─── Mensajes guardados ────────────────────────────────────────────────────

/**
 * Busca o crea la conversación "Mensajes guardados" del usuario.
 * Es una conversación privada donde el único miembro es el usuario mismo.
 */
export async function findOrCreateSavedMessages(userId: string): Promise<string> {
  // Buscar conversaciones donde soy miembro
  const { data: myConvIds } = await db('chat')
    .from('conversacion_miembro')
    .select('conversacion_id')
    .eq('usuario_id', userId);

  if (myConvIds?.length) {
    const ids = (myConvIds as any[]).map((r) => r.conversacion_id as string);
    const { data: convs } = await db('chat')
      .from('conversacion')
      .select('id')
      .in('id', ids)
      .eq('tipo', 'privada')
      .eq('titulo', 'Mensajes guardados')
      .limit(1);

    if ((convs as any[])?.[0]) return (convs as any[])[0].id as string;
  }

  // Crear la conversación de notas personales
  const { data: newConv, error } = await db('chat')
    .from('conversacion')
    .insert({ tipo: 'privada', titulo: 'Mensajes guardados' })
    .select('id')
    .single();
  if (error) throw new Error(error.message);

  await db('chat').from('conversacion_miembro').insert({
    conversacion_id: (newConv as any).id,
    usuario_id: userId,
  });

  return (newConv as any).id as string;
}

// ─── Búsqueda global ───────────────────────────────────────────────────────

export interface SearchConvResult {
  id: string;
  titulo: string;
  tipo: string;
}

export interface SearchMsgResult {
  id: string;
  conversacionId: string;
  text: string;
  createdAt: string;
}

export interface SearchContactResult {
  id: string;
  nombre: string;
  handle: string | null;
  avatarUrl: string | null;
}

export interface GlobalSearchResults {
  conversaciones: SearchConvResult[];
  mensajes: SearchMsgResult[];
  contactos: SearchContactResult[];
}

/**
 * Búsqueda global en conversaciones, mensajes y contactos del usuario.
 * Limita cada sección a 10 resultados.
 */
export async function globalSearch(
  query: string,
  userId: string,
): Promise<GlobalSearchResults> {
  const q = query.trim();
  if (!q) return { conversaciones: [], mensajes: [], contactos: [] };

  // Escapar wildcards de SQL LIKE para prevenir pattern injection
  const safe = q.replace(/[%_\\]/g, '\\$&');

  // IDs de conversaciones del usuario
  const { data: myConvIds } = await db('chat')
    .from('conversacion_miembro')
    .select('conversacion_id')
    .eq('usuario_id', userId);
  const convIds = (myConvIds as any[] ?? []).map((r) => r.conversacion_id as string);

  const [convsRes, msgsRes, contactosRes] = await Promise.all([
    // Conversaciones por título
    convIds.length
      ? db('chat')
          .from('conversacion')
          .select('id, titulo, tipo')
          .in('id', convIds)
          .ilike('titulo', `%${safe}%`)
          .limit(10)
      : Promise.resolve({ data: [] }),

    // Mensajes por texto (busca en metadata_json->>'text')
    convIds.length
      ? db('chat')
          .from('mensaje')
          .select('id, conversacion_id, metadata_json, created_at')
          .in('conversacion_id', convIds)
          .eq('tipo', 'texto')
          .filter('metadata_json->>text', 'ilike', `%${safe}%`)
          .order('created_at', { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [] }),

    // Contactos por nombre o handle
    db('identity')
      .from('usuario_base')
      .select('id, nombre')
      .ilike('nombre', `%${safe}%`)
      .neq('id', userId)
      .limit(10),
  ]);

  const convs: SearchConvResult[] = ((convsRes as any).data ?? []).map((r: any) => ({
    id: r.id, titulo: r.titulo, tipo: r.tipo,
  }));

  const msgs: SearchMsgResult[] = ((msgsRes as any).data ?? []).map((r: any) => ({
    id: r.id,
    conversacionId: r.conversacion_id,
    text: (r.metadata_json as any)?.text ?? '',
    createdAt: r.created_at,
  }));

  // Enriquecer contactos con perfil (avatar, handle)
  const contactBaseIds = ((contactosRes as any).data ?? []).map((r: any) => r.id as string);
  const profilesRes = contactBaseIds.length
    ? await db('identity')
        .from('perfil_usuario')
        .select('user_id, handle, avatar_url')
        .in('user_id', contactBaseIds)
    : { data: [] };
  const profileMap = new Map(
    ((profilesRes as any).data ?? []).map((p: any) => [p.user_id as string, p]),
  );

  const contactos: SearchContactResult[] = ((contactosRes as any).data ?? []).map((r: any) => {
    const p = profileMap.get(r.id) as any;
    return { id: r.id, nombre: r.nombre, handle: p?.handle ?? null, avatarUrl: p?.avatar_url ?? null };
  });

  return { conversaciones: convs, mensajes: msgs, contactos };
}

// ─── Llamadas de voz/video 1:1 ─────────────────────────────────────────────

/**
 * Devuelve el ID del otro miembro en un DM (conversacion tipo 'privada').
 * Devuelve null si la conversación no es un DM de 2 personas o si el usuario
 * es el único miembro (Mensajes guardados).
 */
export async function getDmOtherMemberId(
  conversacionId: string,
  myId: string,
): Promise<string | null> {
  const { data } = await db('chat')
    .from('conversacion_miembro')
    .select('usuario_id')
    .eq('conversacion_id', conversacionId);

  const members = (data ?? []) as { usuario_id: string }[];
  if (members.length !== 2) return null;
  const other = members.find((m) => m.usuario_id !== myId);
  return other?.usuario_id ?? null;
}

/**
 * Envía un mensaje sistema de inicio de llamada.
 * Devuelve el roomName generado.
 */
export async function initiateDmCall(
  conversacionId: string,
  callerId: string,
  hasVideo: boolean,
  /** Nombre de sala explícito; si no se pasa se genera uno aleatorio. */
  roomName?: string,
): Promise<string> {
  const rn = roomName ?? `unichat-dm-${crypto.randomUUID()}`;

  await (supabase.rpc as any)('rpc_send_dm_call_signal', {
    p_conversacion_id: conversacionId,
    p_caller_id: callerId,
    p_call_type: 'llamada_iniciada',
    p_has_video: hasVideo,
    p_room_name: rn,
  });

  return rn;
}

/**
 * Envía un mensaje sistema de fin de llamada con duración.
 */
export async function endDmCall(
  conversacionId: string,
  callerId: string,
  duracion: number,
): Promise<void> {
  await (supabase.rpc as any)('rpc_send_dm_call_signal', {
    p_conversacion_id: conversacionId,
    p_caller_id: callerId,
    p_call_type: 'llamada_terminada',
    p_has_video: false,
    p_duracion: duracion,
  });
}

/**
 * Envía un mensaje sistema de llamada rechazada.
 */
export async function rejectDmCall(
  conversacionId: string,
  callerId: string,
): Promise<void> {
  await (supabase.rpc as any)('rpc_send_dm_call_signal', {
    p_conversacion_id: conversacionId,
    p_caller_id: callerId,
    p_call_type: 'llamada_rechazada',
    p_has_video: false,
  });
}

// ─── Historias (24h) ────────────────────────────────────────────────────────

export interface Historia {
  id: string;
  usuarioId: string;
  texto: string | null;
  imagenUrl: string | null;
  color: string;
  expiresAt: string;
  createdAt: string;
}

export interface StoryGroup {
  usuarioId: string;
  nombre: string;
  avatarUrl: string | null;
  historias: Historia[];
  /** true si el usuario actual ya vio todas las historias de este grupo */
  allViewed: boolean;
}

/** Crea una historia. Si hay imagen, la sube al bucket `stories`. */
export async function createHistoria(
  userId: string,
  texto: string | null,
  imagenFile: File | null,
  color: string,
): Promise<string> {
  let imagenUrl: string | null = null;

  if (imagenFile) {
    const ext  = imagenFile.name.split('.').pop() ?? 'jpg';
    const path = `${userId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('stories').upload(path, imagenFile, {
      upsert: true,
      cacheControl: '3600',
    });
    if (error) throw new Error(error.message);
    // URL firmado de 25h — las historias expiran a las 24h, margen de 1h extra
    const { data: signed } = await supabase.storage
      .from('stories')
      .createSignedUrl(path, 90000); // 25 horas
    imagenUrl = signed?.signedUrl ?? '';
  }

  // RPC en schema public — evita 406 sobre social.historia
  const { data, error } = await supabase.rpc('rpc_crear_historia', {
    p_user_id:    userId,
    p_texto:      texto,
    p_imagen_url: imagenUrl,
    p_color:      color,
  });

  if (error) throw new Error(error.message);
  return (data as any[])[0].id as string;
}

/** Carga las historias activas (<24h) del usuario propio y de sus contactos. */
export async function listActiveHistorias(
  myId: string,
  contactIds: string[],
): Promise<StoryGroup[]> {
  const userIds = [myId, ...contactIds];
  if (!userIds.length) return [];

  const [{ data: historias }, { data: bases }, { data: perfiles }, { data: vistas }] =
    await Promise.all([
      // RPC en schema public — evita 406 sobre social.historia
      supabase.rpc('rpc_get_historias_activas', { p_user_ids: userIds }),
      db('identity').from('usuario_base').select('id, nombre').in('id', userIds),
      db('identity').from('perfil_usuario').select('user_id, avatar_url').in('user_id', userIds),
      // RPC en schema public — evita 406 sobre social.historia_vista
      supabase.rpc('rpc_get_historias_vistas', { p_user_id: myId }),
    ]);

  const baseMap   = new Map((bases   ?? []).map((b: any) => [b.id       as string, b]));
  const perfilMap = new Map((perfiles ?? []).map((p: any) => [p.user_id as string, p]));
  const viewedSet = new Set((vistas  ?? []).map((v: any) => v.historia_id as string));

  const groupMap = new Map<string, StoryGroup>();

  for (const h of (historias ?? []) as any[]) {
    const uid = h.usuario_id as string;
    const base   = baseMap.get(uid)   as any;
    const perfil = perfilMap.get(uid) as any;

    if (!groupMap.has(uid)) {
      groupMap.set(uid, {
        usuarioId: uid,
        nombre:    base?.nombre     ?? 'Usuario',
        avatarUrl: perfil?.avatar_url ?? null,
        historias: [],
        allViewed: true,
      });
    }

    const g = groupMap.get(uid)!;
    g.historias.push({
      id:        h.id,
      usuarioId: uid,
      texto:     h.texto,
      imagenUrl: h.imagen_url,
      color:     h.color,
      expiresAt: h.expires_at,
      createdAt: h.created_at,
    });
    if (!viewedSet.has(h.id)) g.allViewed = false;
  }

  // Poner el propio usuario primero
  const groups = [...groupMap.values()];
  const myIdx = groups.findIndex((g) => g.usuarioId === myId);
  if (myIdx > 0) { const [me] = groups.splice(myIdx, 1); groups.unshift(me); }

  return groups;
}

/** Marca una historia como vista. */
export async function markHistoriaVista(
  historiaId: string,
  userId: string,
): Promise<void> {
  // RPC en schema public — evita 406 sobre social.historia_vista
  await supabase.rpc('rpc_marcar_historia_vista', {
    p_historia_id: historiaId,
    p_user_id:     userId,
  });
}

function getStoryStoragePath(signedUrl: string): string | null {
  try {
    const url = new URL(signedUrl);
    const marker = '/storage/v1/object/sign/stories/';
    const markerIndex = url.pathname.indexOf(marker);
    if (markerIndex < 0) return null;
    return decodeURIComponent(url.pathname.slice(markerIndex + marker.length));
  } catch {
    return null;
  }
}

/** Elimina una historia propia y limpia su imagen del bucket cuando corresponde. */
export async function deleteHistoria(historiaId: string): Promise<void> {
  const { data, error } = await supabase.rpc('rpc_eliminar_historia', {
    p_historia_id: historiaId,
  });

  if (error) throw new Error(error.message);

  const result = Array.isArray(data) ? data[0] : data;
  const imageUrl = result && typeof result === 'object' && 'imagen_url' in result
    ? (result.imagen_url as string | null)
    : null;
  const storagePath = imageUrl ? getStoryStoragePath(imageUrl) : null;

  if (storagePath) {
    await supabase.storage.from('stories').remove([storagePath]);
  }
}
