import type { TipoConversacion, TipoMensaje } from '../../shared/types/database';

/**
 * View-models del feature chat.
 * Las filas crudas de Supabase se mapean a estas formas en service.ts.
 */

export interface ConversationListItem {
  id: string;
  titulo: string;
  tipo: TipoConversacion;
  cursoId: string | null;
  grupoId: string | null;
  createdAt: string;
  lastMessageAt: string | null;
  lastMessageText: string | null;
}

/** Información de un archivo adjunto en un mensaje. */
export interface MediaInfo {
  url: string;
  nombre: string;
  size: number;          // bytes
  mimeType: string;
  mediaType: 'video' | 'imagen' | 'archivo' | 'audio';
}

/** Info del mensaje citado cuando se responde a otro mensaje. */
export interface ReplyInfo {
  id: string;
  text: string;
  remitenteId: string | null;
}

export interface ChatMessage {
  id: string;
  conversacionId: string;
  remitenteId: string | null;
  tipo: TipoMensaje;
  text: string;
  createdAt: string;
  pending?: boolean;
  /** true si el mensaje fue editado (editado_at no es null) */
  editadoAt?: string;
  /** true si el mensaje fue eliminado (soft delete) */
  eliminadoAt?: string;
  /** Presente en mensajes de tipo 'documento' con adjunto multimedia. */
  media?: MediaInfo;
  /** Presente cuando el mensaje es una respuesta a otro. */
  replyTo?: ReplyInfo;
  /** Presente cuando el mensaje es una encuesta. */
  poll?: PollInfo;
  /** Presente en mensajes de tipo 'sistema' que son señales de llamada. */
  callSignal?: CallSignal;
  /** Presente cuando el mensaje es un sticker. */
  sticker?: StickerInfo;
  /** IDs de usuarios mencionados explícitamente en el texto. */
  mentionIds?: string[];
}

export interface UserMini {
  id: string;
  nombre: string;
  handle: string | null;
  avatarUrl: string | null;
}

export function belongsTo(c: ConversationListItem, ctx: 'academico' | 'personal'): boolean {
  // ARQ-3: switch exhaustivo sobre TipoConversacion para que TypeScript detecte
  // valores faltantes si se añaden nuevos tipos en el futuro.
  switch (c.tipo) {
    case 'grupal':
    case 'institucional': return ctx === 'academico';
    case 'privada':       return ctx === 'personal';
    // 'canal' y 'canal_personal' se muestran en secciones separadas (Servidores / Sidebar channels)
    // y no pertenecen a ningún contexto de chat principal.
    case 'canal':
    case 'canal_personal': return false;
  }
}

/** Extrae el texto legible del metadata_json de un mensaje. */
export function extractText(metadata: Record<string, unknown> | null): string {
  if (!metadata) return '';
  // Encuesta: devolver la pregunta como texto de preview
  if (metadata['tipo'] === 'encuesta') {
    const q = metadata['pregunta'];
    return typeof q === 'string' ? `📊 ${q}` : '📊 Encuesta';
  }
  // Sticker — texto de preview
  if (metadata['tipo'] === 'sticker') {
    const n = metadata['nombre'];
    return typeof n === 'string' ? `🏷️ ${n}` : '🏷️ Sticker';
  }

  // Señal de llamada — usar texto descriptivo
  const ct = metadata['callType'];
  if (ct === 'llamada_iniciada') {
    return metadata['hasVideo'] ? '📹 Videollamada iniciada' : '📞 Llamada de voz iniciada';
  }
  if (ct === 'llamada_terminada') {
    const dur = metadata['duracion'];
    const durStr = typeof dur === 'number' ? ` · ${dur < 60 ? `${dur}s` : `${Math.floor(dur / 60)}m ${dur % 60}s`}` : '';
    return `📞 Llamada terminada${durStr}`;
  }
  if (ct === 'llamada_rechazada') return '📞 Llamada rechazada';

  const t = metadata['text'];
  if (typeof t === 'string') return t;
  // Para mensajes de media, el "texto" es el nombre del archivo
  const nombre = metadata['nombre'];
  return typeof nombre === 'string' ? nombre : '';
}

export function extractMentionIds(metadata: Record<string, unknown> | null): string[] {
  if (!metadata || !Array.isArray(metadata['mentionIds'])) return [];
  return metadata['mentionIds'].filter((id): id is string => typeof id === 'string');
}

/** Extrae la info de multimedia si el mensaje es un adjunto. */
export function extractMedia(metadata: Record<string, unknown> | null): MediaInfo | undefined {
  if (!metadata) return undefined;
  const { url, nombre, size, mimeType, mediaType } = metadata as Record<string, unknown>;
  if (
    typeof url !== 'string' ||
    typeof mediaType !== 'string' ||
    !['video', 'imagen', 'archivo', 'audio'].includes(mediaType)
  ) return undefined;
  return {
    url,
    nombre: typeof nombre === 'string' ? nombre : 'archivo',
    size: typeof size === 'number' ? size : 0,
    mimeType: typeof mimeType === 'string' ? mimeType : '',
    mediaType: mediaType as MediaInfo['mediaType'],
  };
}

/** Devuelve la categoría de media según el MIME type. */
export function mediaTypeFromMime(mimeType: string): MediaInfo['mediaType'] {
  if (mimeType.startsWith('video/'))  return 'video';
  if (mimeType.startsWith('image/'))  return 'imagen';
  if (mimeType.startsWith('audio/'))  return 'audio';
  return 'archivo';
}

export function fileExtension(name: string): string {
  const extension = name.split('.').pop();
  return extension && extension !== name ? extension.toUpperCase() : 'FILE';
}

export function fileTypeLabel(name: string, mimeType: string): string {
  const extension = fileExtension(name);
  if (mimeType.includes('word') || extension === 'DOC' || extension === 'DOCX') return 'Documento de Word';
  if (mimeType.includes('excel') || mimeType.includes('spreadsheet') || extension === 'XLS' || extension === 'XLSX') return 'Hoja de cálculo';
  if (mimeType.includes('powerpoint') || mimeType.includes('presentation') || extension === 'PPT' || extension === 'PPTX') return 'Presentación';
  if (mimeType === 'application/pdf' || extension === 'PDF') return 'Documento PDF';
  if (extension === 'ZIP' || extension === 'RAR') return 'Archivo comprimido';
  return `${extension} · Archivo`;
}

/** Extrae la info del mensaje citado (reply) si existe en el metadata. */
export function extractReplyTo(metadata: Record<string, unknown> | null): ReplyInfo | undefined {
  if (!metadata) return undefined;
  const rt = metadata['replyTo'] as Record<string, unknown> | undefined;
  if (!rt || typeof rt['id'] !== 'string') return undefined;
  return {
    id: rt['id'],
    text: typeof rt['text'] === 'string' ? rt['text'] : '',
    remitenteId: typeof rt['remitenteId'] === 'string' ? rt['remitenteId'] : null,
  };
}

/** Info de un sticker enviado en un mensaje. */
export interface StickerInfo {
  url: string;
  stickerId?: string;
  packId?: string;
  nombre?: string;
}

/** Extrae la info de sticker si el metadata tiene tipo:'sticker'. */
export function extractSticker(metadata: Record<string, unknown> | null): StickerInfo | undefined {
  if (!metadata || metadata['tipo'] !== 'sticker') return undefined;
  const url = metadata['url'];
  if (typeof url !== 'string') return undefined;
  return {
    url,
    stickerId: typeof metadata['stickerId'] === 'string' ? metadata['stickerId'] : undefined,
    packId:    typeof metadata['packId']    === 'string' ? metadata['packId']    : undefined,
    nombre:    typeof metadata['nombre']    === 'string' ? metadata['nombre']    : undefined,
  };
}

/** Señal de llamada 1:1 embebida en un mensaje sistema. */
export interface CallSignal {
  callType: 'llamada_iniciada' | 'llamada_terminada' | 'llamada_rechazada';
  callerId: string;
  roomName: string;
  hasVideo: boolean;
  duracion?: number; // segundos, solo en llamada_terminada
}

/** Extrae la señal de llamada si el metadata_json la contiene. */
export function extractCallSignal(metadata: Record<string, unknown> | null): CallSignal | undefined {
  if (!metadata) return undefined;
  const ct = metadata['callType'];
  if (ct !== 'llamada_iniciada' && ct !== 'llamada_terminada' && ct !== 'llamada_rechazada') return undefined;
  const callerId = metadata['callerId'];
  const roomName = metadata['roomName'];
  if (typeof callerId !== 'string' || typeof roomName !== 'string') return undefined;
  return {
    callType:  ct as CallSignal['callType'],
    callerId,
    roomName,
    hasVideo:  metadata['hasVideo'] === true,
    duracion:  typeof metadata['duracion'] === 'number' ? metadata['duracion'] : undefined,
  };
}

/** Info de una encuesta dentro de metadata_json. */
export interface PollInfo {
  pregunta: string;
  opciones: string[];
}

/** Extrae la info de encuesta si el metadata tiene tipo:'encuesta'. */
export function extractPoll(metadata: Record<string, unknown> | null): PollInfo | undefined {
  if (!metadata || metadata['tipo'] !== 'encuesta') return undefined;
  const pregunta = metadata['pregunta'];
  const opciones = metadata['opciones'];
  if (typeof pregunta !== 'string' || !Array.isArray(opciones)) return undefined;
  return { pregunta, opciones: opciones.filter((o): o is string => typeof o === 'string') };
}

/** Formatea bytes en KB / MB legibles. */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024)        return `${bytes} B`;
  if (bytes < 1048576)     return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}
