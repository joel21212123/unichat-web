import { supabase, db as schemaDb, realtimeChannel } from '../../shared/lib/supabase';
import type { ChatMessage, ConversationListItem, MediaInfo, ReplyInfo, UserMini } from './model';
import { extractText, extractMedia, extractPoll, extractReplyTo, extractCallSignal, extractSticker, extractMentionIds, mediaTypeFromMime } from './model';

/**
 * Capa de servicio: única superficie con Supabase.
 * Las hooks se quedan en hooks.ts; las vistas no llaman a Supabase.
 */

export async function listMyConversations(): Promise<ConversationListItem[]> {
  const { data, error } = await supabase
    .schema('chat')
    .from('v_mis_conversaciones' as 'conversacion')
    .select('*')
    .order('last_message_at', { ascending: false, nullsFirst: false });

  if (error) throw error;
  if (!data) return [];

  return data.map((r) => {
    const row = r as unknown as {
      id: string; titulo: string | null; tipo: 'grupal' | 'privada' | 'institucional' | 'canal_personal';
      curso_id: string | null; grupo_id: string | null; created_at: string;
      last_message_at: string | null; last_message_text: string | null;
    };
    return {
      id: row.id,
      titulo: row.titulo ?? 'Conversación',
      tipo: row.tipo,
      cursoId: row.curso_id,
      grupoId: row.grupo_id,
      createdAt: row.created_at,
      lastMessageAt: row.last_message_at,
      lastMessageText: row.last_message_text,
    };
  });
}

export async function listMessages(conversationId: string, limit = 50): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .schema('chat')
    .from('mensaje')
    .select('id, conversacion_id, remitente_id, tipo, metadata_json, created_at, editado_at, eliminado_at')
    .eq('conversacion_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? [])
    .reverse()
    .map((m) => ({
      id: m.id,
      conversacionId: m.conversacion_id,
      remitenteId: m.remitente_id,
      tipo: m.tipo,
      text: extractText(m.metadata_json),
      createdAt: m.created_at,
      editadoAt: m.editado_at ?? undefined,
      eliminadoAt: m.eliminado_at ?? undefined,
      media: extractMedia(m.metadata_json),
      replyTo: extractReplyTo(m.metadata_json),
      poll:       extractPoll(m.metadata_json),
      callSignal: extractCallSignal(m.metadata_json),
      sticker:    extractSticker(m.metadata_json),
      mentionIds: extractMentionIds(m.metadata_json),
    }));
}

export async function sendTextMessage(
  conversationId: string,
  senderId: string,
  text: string,
  replyTo?: ReplyInfo,
  mentionIds: string[] = [],
): Promise<ChatMessage> {
  const trimmed = text.trim();
  if (!trimmed) throw new Error('Mensaje vacío');

  const metadata: Record<string, unknown> = { text: trimmed };
  if (replyTo) metadata['replyTo'] = { id: replyTo.id, text: replyTo.text, remitenteId: replyTo.remitenteId };
  if (mentionIds.length) metadata['mentionIds'] = [...new Set(mentionIds)];

  const { data, error } = await supabase
    .schema('chat')
    .from('mensaje')
    .insert({
      conversacion_id: conversationId,
      remitente_id: senderId,
      tipo: 'texto',
      metadata_json: metadata,
    })
    .select('id, conversacion_id, remitente_id, tipo, metadata_json, created_at')
    .single();

  if (error) throw error;
  return {
    id: data.id,
    conversacionId: data.conversacion_id,
    remitenteId: data.remitente_id,
    tipo: data.tipo,
    text: extractText(data.metadata_json),
    createdAt: data.created_at,
    replyTo: extractReplyTo(data.metadata_json),
    mentionIds: extractMentionIds(data.metadata_json),
  };
}

/** Lista perfiles de miembros visibles de una conversación para el selector de menciones. */
export async function listConversationUsers(conversationId: string): Promise<UserMini[]> {
  const { data, error } = await schemaDb('chat')
    .from('conversacion_miembro')
    .select('usuario_id')
    .eq('conversacion_id', conversationId);
  if (error) throw error;
  const users = await fetchUsers((data ?? []).map((row: { usuario_id: string }) => row.usuario_id));
  return Object.values(users).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

// ── Media (Storage) ───────────────────────────────────────────────────────────

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

const MIME_BY_EXTENSION: Record<string, string> = {
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  pdf: 'application/pdf',
  zip: 'application/zip',
  rar: 'application/vnd.rar',
};

function resolvedMimeType(file: File): string {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  return file.type || MIME_BY_EXTENSION[extension] || 'application/octet-stream';
}

// ── Antivirus: escaneo con SHA-256 + VirusTotal (via Edge Function) ──────────

/**
 * Calcula el SHA-256 del archivo en el navegador usando Web Crypto API.
 * No envía el archivo a ningún servidor — solo el hash (64 caracteres).
 */
async function sha256Hex(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

interface ScanResult {
  status: 'clean' | 'malicious' | 'unknown';
  detections?: number;
  total?: number;
  malwareName?: string;
}

/**
 * Consulta la Edge Function `scan-file` con el SHA-256 del archivo.
 * Si VirusTotal no lo conoce devuelve 'unknown' y se permite el envío.
 * Nunca bloquea por error de red (fail-open).
 */
async function scanFile(file: File): Promise<ScanResult> {
  try {
    const hash = await sha256Hex(file);
    const { data, error } = await supabase.functions.invoke<ScanResult>('scan-file', {
      body: { hash },
    });
    if (error || !data) return { status: 'unknown' };
    return data;
  } catch {
    return { status: 'unknown' }; // error de red → fail open
  }
}

/**
 * Sube un archivo al bucket `chat-media` y devuelve la URL pública
 * junto con los metadatos del archivo. El video/imagen/archivo queda
 * en el CDN de Supabase Storage; la BD solo guarda la URL.
 *
 * ⚠️  Antes de subir se calcula el SHA-256 y se consulta VirusTotal.
 *     Si ≥ 2 motores lo marcan como malicioso, se lanza un error y
 *     el archivo NUNCA llega a Storage ni a la BD.
 */
export async function uploadChatMedia(
  file: File,
  conversacionId: string,
  userId: string,
  onScanComplete?: () => void,
): Promise<MediaInfo> {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`El archivo supera el límite de 50 MB (${(file.size / 1048576).toFixed(1)} MB).`);
  }

  // ── 1. Escaneo antivirus (solo el hash, nunca el archivo completo) ─────────
  const scan = await scanFile(file);
  if (scan.status === 'malicious') {
    const engines = scan.detections ?? '?';
    const total   = scan.total   ?? '?';
    const name    = scan.malwareName ? ` (${scan.malwareName})` : '';
    throw new Error(
      `🚫 Archivo bloqueado: detectado como malicioso por ${engines}/${total} motores antivirus${name}. No se puede enviar.`,
    );
  }

  // ── 2. Notificar que el escaneo terminó (antes de subir) ────────────────
  onScanComplete?.();

  // ── 3. Upload a Supabase Storage ──────────────────────────────────────────
  const ext  = file.name.split('.').pop() ?? 'bin';
  const contentType = resolvedMimeType(file);
  const path = `${conversacionId}/${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const { error } = await supabase.storage
    .from('chat-media')
    .upload(path, file, { contentType, upsert: false });

  if (error) throw new Error(error.message);

  const { data: signed, error: signedErr } = await supabase.storage
    .from('chat-media')
    .createSignedUrl(path, 2592000); // 30 días

  if (signedErr) throw new Error(signedErr.message);
  if (!signed?.signedUrl) throw new Error('No se pudo generar URL firmada para el archivo.');

  return {
    url:       signed.signedUrl,
    nombre:    file.name,
    size:      file.size,
    mimeType:  contentType,
    mediaType: mediaTypeFromMime(contentType),
  };
}

/**
 * Regenera un URL firmado para un archivo de chat-media existente.
 * Útil cuando el URL original expiró (30 días) y el usuario abre una conversación antigua.
 * El path se extrae del metadata_json.url o se reconstruye a partir de los parámetros.
 */
export async function refreshChatMediaUrl(storagePath: string): Promise<string> {
  const { data } = await supabase.storage
    .from('chat-media')
    .createSignedUrl(storagePath, 3600); // 1 hora (uso inmediato)
  return data?.signedUrl ?? '';
}

/**
 * Inserta un mensaje de tipo 'documento' con el adjunto multimedia.
 * El video/imagen no se almacena en la BD — solo la URL del Storage.
 */
export async function sendMediaMessage(
  conversacionId: string,
  senderId: string,
  media: MediaInfo,
): Promise<ChatMessage> {
  const { data, error } = await supabase
    .schema('chat')
    .from('mensaje')
    .insert({
      conversacion_id: conversacionId,
      remitente_id:    senderId,
      tipo:            'documento',
      metadata_json:   media,
    })
    .select('id, conversacion_id, remitente_id, tipo, metadata_json, created_at')
    .single();

  if (error) throw error;
  return {
    id:             data.id,
    conversacionId: data.conversacion_id,
    remitenteId:    data.remitente_id,
    tipo:           data.tipo,
    text:           media.nombre,
    createdAt:      data.created_at,
    media,
  };
}

export async function fetchUsers(ids: string[]): Promise<Record<string, UserMini>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return {};

  const [{ data: bases, error: e1 }, { data: profiles, error: e2 }] = await Promise.all([
    schemaDb('identity').from('usuario_base').select('id, nombre').in('id', unique),
    schemaDb('identity').from('perfil_usuario').select('user_id, handle, avatar_url').in('user_id', unique),
  ]);

  if (e1) throw e1;
  if (e2) throw e2;

  const profileById = new Map((profiles ?? []).map((p: any) => [p.user_id as string, p as any]));
  const out: Record<string, UserMini> = {};
  for (const b of bases ?? []) {
    const p = profileById.get(b.id) as any;
    out[b.id] = {
      id: b.id,
      nombre: b.nombre,
      handle: p?.handle ?? null,
      avatarUrl: p?.avatar_url ?? null,
    };
  }
  return out;
}

// ── Reacciones ────────────────────────────────────────────────────────────────

export interface Reaccion {
  mensajeId: string;
  usuarioId: string;
  emoji: string;
}


/** Carga todas las reacciones de un conjunto de mensajes. */
export async function listReacciones(mensajeIds: string[]): Promise<Reaccion[]> {
  if (!mensajeIds.length) return [];
  const { data } = await schemaDb('chat')
    .from('mensaje_reaccion')
    .select('mensaje_id, usuario_id, emoji')
    .in('mensaje_id', mensajeIds);
  return ((data ?? []) as any[]).map((r) => ({
    mensajeId: r.mensaje_id,
    usuarioId: r.usuario_id,
    emoji: r.emoji,
  }));
}

/** Toggle: si ya existe esa reacción la elimina, si no existe la inserta. */
export async function toggleReaccion(
  mensajeId: string,
  usuarioId: string,
  emoji: string,
  conversacionId: string,
): Promise<'added' | 'removed'> {
  // ARQ-6: delete-first elimina el TOCTOU del patrón SELECT → DELETE/INSERT.
  // Si el row existía, el DELETE lo elimina atómicamente → 'removed'.
  // Si no existía, el DELETE no afecta nada y el upsert lo inserta → 'added'.
  // ignoreDuplicates evita errores en double-tap concurrente.
  const { data: deleted } = await schemaDb('chat')
    .from('mensaje_reaccion')
    .delete()
    .eq('mensaje_id', mensajeId)
    .eq('usuario_id', usuarioId)
    .eq('emoji', emoji)
    .select('emoji');

  if (deleted?.length) return 'removed';

  await schemaDb('chat').from('mensaje_reaccion').upsert(
    { mensaje_id: mensajeId, usuario_id: usuarioId, emoji, conversacion_id: conversacionId },
    { onConflict: 'mensaje_id,usuario_id,emoji', ignoreDuplicates: true },
  );
  return 'added';
}

/** Suscripción realtime a INSERT y DELETE de reacciones en una conversación. */
export function subscribeToReacciones(
  conversacionId: string,
  onInsert: (r: Reaccion) => void,
  onDelete: (r: Reaccion) => void,
): () => void {
  const channel = realtimeChannel(`reacciones:${conversacionId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'chat', table: 'mensaje_reaccion',
        filter: `conversacion_id=eq.${conversacionId}` },
      (payload) => {
        const r = payload.new as any;
        onInsert({ mensajeId: r.mensaje_id, usuarioId: r.usuario_id, emoji: r.emoji });
      },
    )
    .on(
      'postgres_changes',
      { event: 'DELETE', schema: 'chat', table: 'mensaje_reaccion',
        filter: `conversacion_id=eq.${conversacionId}` },
      (payload) => {
        const r = payload.old as any;
        onDelete({ mensajeId: r.mensaje_id, usuarioId: r.usuario_id, emoji: r.emoji });
      },
    )
    .subscribe();
  return () => { supabase.removeChannel(channel); };
}

// ── Lecturas / doble check ─────────────────────────────────────────────────

/** Marca una lista de mensajes como leídos por el usuario actual. */
export async function markMessagesRead(
  mensajeIds: string[],
  usuarioId: string,
  conversacionId: string,
): Promise<void> {
  if (!mensajeIds.length) return;
  await schemaDb('chat')
    .from('mensaje_lectura')
    .upsert(
      mensajeIds.map((id) => ({
        mensaje_id:      id,
        usuario_id:      usuarioId,
        conversacion_id: conversacionId,
      })),
      { onConflict: 'mensaje_id,usuario_id', ignoreDuplicates: true },
    );
}

/** Devuelve un mapa mensajeId → [userIds que lo leyeron]. */
export async function listReadBy(mensajeIds: string[]): Promise<Record<string, string[]>> {
  if (!mensajeIds.length) return {};
  const { data } = await schemaDb('chat')
    .from('mensaje_lectura')
    .select('mensaje_id, usuario_id')
    .in('mensaje_id', mensajeIds);
  const result: Record<string, string[]> = {};
  for (const r of (data ?? []) as any[]) {
    if (!result[r.mensaje_id]) result[r.mensaje_id] = [];
    result[r.mensaje_id].push(r.usuario_id);
  }
  return result;
}

/** Suscripción realtime a nuevas lecturas en una conversación. */
export function subscribeToLecturas(
  conversacionId: string,
  onRead: (mensajeId: string, usuarioId: string) => void,
): () => void {
  const channel = realtimeChannel(`lecturas:${conversacionId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'chat', table: 'mensaje_lectura',
        filter: `conversacion_id=eq.${conversacionId}` },
      (payload) => {
        const r = payload.new as any;
        onRead(r.mensaje_id, r.usuario_id);
      },
    )
    .subscribe();
  return () => { supabase.removeChannel(channel); };
}

/**
 * Suscripción a INSERT en chat.mensaje filtrado por conversación.
 * Devuelve un cleanup que cancela la subscripción.
 */
export function subscribeToMessages(
  conversationId: string,
  onInsert: (m: ChatMessage) => void,
  onUpdate?: (m: ChatMessage) => void,
): () => void {
  const channel = realtimeChannel(`chat:${conversationId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'chat',
        table: 'mensaje',
        filter: `conversacion_id=eq.${conversationId}`,
      },
      (payload) => {
        const m = payload.new as {
          id: string; conversacion_id: string; remitente_id: string | null;
          tipo: 'texto' | 'documento' | 'sistema'; metadata_json: Record<string, unknown> | null;
          created_at: string; editado_at?: string; eliminado_at?: string;
        };
        onInsert({
          id: m.id,
          conversacionId: m.conversacion_id,
          remitenteId: m.remitente_id,
          tipo: m.tipo,
          text: extractText(m.metadata_json),
          createdAt: m.created_at,
          editadoAt: m.editado_at ?? undefined,
          eliminadoAt: m.eliminado_at ?? undefined,
          media: extractMedia(m.metadata_json),
          replyTo: extractReplyTo(m.metadata_json),
          poll:       extractPoll(m.metadata_json),
          callSignal: extractCallSignal(m.metadata_json),
          sticker:    extractSticker(m.metadata_json),
        });
      },
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'chat',
        table: 'mensaje',
        filter: `conversacion_id=eq.${conversationId}`,
      },
      (payload) => {
        if (onUpdate) {
          const m = payload.new as {
            id: string; conversacion_id: string; remitente_id: string | null;
            tipo: 'texto' | 'documento' | 'sistema'; metadata_json: Record<string, unknown> | null;
            created_at: string; editado_at?: string; eliminado_at?: string;
          };
          onUpdate({
            id: m.id,
            conversacionId: m.conversacion_id,
            remitenteId: m.remitente_id,
            tipo: m.tipo,
            text: extractText(m.metadata_json),
            createdAt: m.created_at,
            editadoAt: m.editado_at ?? undefined,
            eliminadoAt: m.eliminado_at ?? undefined,
            media: extractMedia(m.metadata_json),
            replyTo: extractReplyTo(m.metadata_json),
            poll:       extractPoll(m.metadata_json),
            callSignal: extractCallSignal(m.metadata_json),
            sticker:    extractSticker(m.metadata_json),
          });
        }
      },
    )
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}

// ── Editar / Eliminar mensaje (ventana de 5 minutos) ──────────────────────────

/**
 * Edita el texto de un mensaje (solo si el usuario es el remitente
 * y no pasaron más de 5 minutos desde su creación).
 */
export async function updateMessage(
  mensajeId: string,
  userId: string,
  newText: string,
): Promise<{ editadoAt: string }> {
  const trimmed = newText.trim();
  if (!trimmed) throw new Error('El mensaje no puede estar vacío.');

  // Verificar que el mensaje es del usuario y dentro de los 5 minutos
  const { data: msg, error: readErr } = await supabase
    .schema('chat')
    .from('mensaje')
    .select('remitente_id, created_at, editado_at')
    .eq('id', mensajeId)
    .single();

  if (readErr || !msg) throw new Error('Mensaje no encontrado.');
  if (msg.remitente_id !== userId) throw new Error('Solo puedes editar tus propios mensajes.');

  const minutosDesdeCreacion = (Date.now() - new Date(msg.created_at).getTime()) / 60000;
  if (minutosDesdeCreacion > 5) throw new Error('Solo puedes editar mensajes dentro de los primeros 5 minutos.');

  const metadata: Record<string, unknown> = { text: trimmed };
  const editadoAt = new Date().toISOString();

  const { error } = await supabase
    .schema('chat')
    .from('mensaje')
    .update({ metadata_json: metadata, editado_at: editadoAt })
    .eq('id', mensajeId)
    .eq('remitente_id', userId);

  if (error) throw new Error(error.message);
  return { editadoAt };
}

/**
 * Soft-delete: marca el mensaje como eliminado reemplazando el texto
 * por "Mensaje eliminado" y seteando eliminado_at.
 * Solo si el usuario es el remitente y no pasaron más de 5 minutos.
 */
export async function deleteMessage(
  mensajeId: string,
  userId: string,
): Promise<{ eliminadoAt: string }> {
  // Verificar que el mensaje es del usuario y dentro de los 5 minutos
  const { data: msg, error: readErr } = await supabase
    .schema('chat')
    .from('mensaje')
    .select('remitente_id, created_at, eliminado_at')
    .eq('id', mensajeId)
    .single();

  if (readErr || !msg) throw new Error('Mensaje no encontrado.');
  if (msg.remitente_id !== userId) throw new Error('Solo puedes eliminar tus propios mensajes.');

  const minutosDesdeCreacion = (Date.now() - new Date(msg.created_at).getTime()) / 60000;
  if (minutosDesdeCreacion > 5) throw new Error('Solo puedes eliminar mensajes dentro de los primeros 5 minutos.');

  const eliminadoAt = new Date().toISOString();

  const { error } = await supabase
    .schema('chat')
    .from('mensaje')
    .update({
      metadata_json: { text: 'Mensaje eliminado' },
      eliminado_at: eliminadoAt,
    })
    .eq('id', mensajeId)
    .eq('remitente_id', userId);

  if (error) throw new Error(error.message);
  return { eliminadoAt };
}

// ── Stickers ──────────────────────────────────────────────────────────────────

/** Envía un sticker como mensaje. */
export async function sendStickerMessage(
  conversacionId: string,
  senderId: string,
  stickerId: string,
  packId: string,
  imagenUrl: string,
  nombre?: string,
): Promise<ChatMessage> {
  const metadata: Record<string, unknown> = {
    tipo:      'sticker',
    url:       imagenUrl,
    stickerId,
    packId,
    nombre:    nombre ?? null,
  };

  const { data, error } = await supabase
    .schema('chat')
    .from('mensaje')
    .insert({
      conversacion_id: conversacionId,
      remitente_id:    senderId,
      tipo:            'documento',
      metadata_json:   metadata,
    })
    .select('id, conversacion_id, remitente_id, tipo, metadata_json, created_at')
    .single();

  if (error) throw error;
  return {
    id:             data.id,
    conversacionId: data.conversacion_id,
    remitenteId:    data.remitente_id,
    tipo:           data.tipo,
    text:           extractText(data.metadata_json),
    createdAt:      data.created_at,
    sticker:        extractSticker(data.metadata_json),
  };
}

// ── Encuestas (Polls) ─────────────────────────────────────────────────────────

export interface VotoInfo {
  mensajeId: string;
  usuarioId: string;
  opcionIdx: number;
}

/** Inserta un mensaje con tipo de encuesta en el metadata_json. */
export async function sendPollMessage(
  conversacionId: string,
  senderId: string,
  pregunta: string,
  opciones: string[],
): Promise<ChatMessage> {
  const metadata: Record<string, unknown> = {
    tipo: 'encuesta',
    pregunta,
    opciones,
  };

  const { data, error } = await supabase
    .schema('chat')
    .from('mensaje')
    .insert({
      conversacion_id: conversacionId,
      remitente_id:    senderId,
      tipo:            'texto',
      metadata_json:   metadata,
    })
    .select('id, conversacion_id, remitente_id, tipo, metadata_json, created_at')
    .single();

  if (error) throw error;
  return {
    id:             data.id,
    conversacionId: data.conversacion_id,
    remitenteId:    data.remitente_id,
    tipo:           data.tipo,
    text:           extractText(data.metadata_json),
    createdAt:      data.created_at,
    poll:           extractPoll(data.metadata_json),
  };
}

/** Vota en una encuesta (upsert — cambia el voto si ya existe uno). */
export async function votarEncuesta(
  mensajeId: string,
  userId: string,
  opcionIdx: number,
): Promise<void> {
  const { error } = await schemaDb('chat')
    .from('mensaje_voto')
    .upsert(
      { mensaje_id: mensajeId, usuario_id: userId, opcion_idx: opcionIdx },
      { onConflict: 'mensaje_id,usuario_id' },
    );
  if (error) throw new Error(error.message);
}

/** Carga los votos para un conjunto de mensajes. */
export async function listVotos(mensajeIds: string[]): Promise<VotoInfo[]> {
  if (!mensajeIds.length) return [];
  const { data } = await schemaDb('chat')
    .from('mensaje_voto')
    .select('mensaje_id, usuario_id, opcion_idx')
    .in('mensaje_id', mensajeIds);
  return ((data ?? []) as any[]).map((r) => ({
    mensajeId:  r.mensaje_id,
    usuarioId:  r.usuario_id,
    opcionIdx:  r.opcion_idx,
  }));
}

/**
 * Suscripción Realtime a votos de encuestas dentro de una conversación.
 * Filtra en JS por los mensajes actuales de la conversación.
 *
 * PERF-6 (limitación conocida): `mensaje_voto` no tiene columna `conversacion_id`,
 * por lo que no se puede añadir un filtro server-side con Realtime.
 * Para eliminar el fan-out global habría que añadir `conversacion_id` a la tabla
 * y migrar el insert en `votarEncuesta`. Pendiente para FASE 3.
 */
export function subscribeToPollVotes(
  conversacionId: string,
  mensajeIds: () => string[],
  onVote: (v: VotoInfo) => void,
): () => void {
  const channel = realtimeChannel(`votos:${conversacionId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'chat', table: 'mensaje_voto' },
      (payload) => {
        const row = (payload.new ?? payload.old ?? {}) as Record<string, unknown>;
        const ids = mensajeIds();
        if (typeof row.mensaje_id === 'string' && ids.includes(row.mensaje_id)) {
          onVote({
            mensajeId:  row.mensaje_id as string,
            usuarioId:  row.usuario_id as string,
            opcionIdx:  row.opcion_idx as number,
          });
        }
      },
    )
    .subscribe();
  return () => { supabase.removeChannel(channel); };
}
