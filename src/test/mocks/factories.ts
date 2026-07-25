import type { ChatMessage, ConversationListItem, MediaInfo, PollInfo } from '../../features/chat/model';
import type { ContactUser, EstadoPresencia, EstadoRelacion } from '../../features/contacts/service';
import type { Notificacion } from '../../features/notifications/service';

/**
 * Test data factories for consistent test fixtures.
 */

// ── Chat ─────────────────────────────────────────────────────────────────────

export function createConversationListItem(
  overrides: Partial<ConversationListItem> = {},
): ConversationListItem {
  return {
    id: 'conv-1',
    titulo: 'Test Conversation',
    tipo: 'grupal',
    cursoId: null,
    grupoId: null,
    createdAt: '2026-06-01T00:00:00Z',
    lastMessageAt: null,
    lastMessageText: null,
    ...overrides,
  };
}

export function createChatMessage(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 'msg-1',
    conversacionId: 'conv-1',
    remitenteId: 'user-1',
    tipo: 'texto',
    text: 'Hello world',
    createdAt: '2026-06-01T12:00:00Z',
    ...overrides,
  };
}

export function createMediaInfo(overrides: Partial<MediaInfo> = {}): MediaInfo {
  return {
    url: 'https://example.com/file.jpg',
    nombre: 'photo.jpg',
    size: 1024,
    mimeType: 'image/jpeg',
    mediaType: 'imagen',
    ...overrides,
  };
}

export function createPollInfo(overrides: Partial<PollInfo> = {}): PollInfo {
  return {
    pregunta: 'Favorite color?',
    opciones: ['Red', 'Blue'],
    totalVotos: 0,
    ...overrides,
  };
}

// ── Contacts ─────────────────────────────────────────────────────────────────

export function createContactUser(overrides: Partial<ContactUser> = {}): ContactUser {
  return {
    id: 'contact-1',
    nombre: 'Test User',
    handle: 'testuser',
    avatarUrl: null,
    rol: 'Alumno',
    presencia: 'offline' as EstadoPresencia,
    lastSeenAt: null,
    relacion: 'aceptado' as EstadoRelacion,
    solicitanteId: null,
    silenciado: false,
    ...overrides,
  };
}

// ── Notifications ────────────────────────────────────────────────────────────

export function createNotification(overrides: Partial<Notificacion> = {}): Notificacion {
  return {
    id: 'notif-1',
    usuario_id: 'user-1',
    tipo: 'sistema',
    titulo: 'Test notification',
    cuerpo: 'Test body',
    leida: false,
    entidad_tipo: null,
    entidad_id: null,
    created_at: '2026-06-01T12:00:00Z',
    ...overrides,
  };
}

// ── Auth ─────────────────────────────────────────────────────────────────────

export function createSession(userId = 'user-1') {
  return {
    access_token: 'fake-access-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Date.now() + 3600000,
    refresh_token: 'fake-refresh-token',
    user: {
      id: userId,
      email: 'test@ucvvirtual.edu.pe',
      user_metadata: { nombre: 'Test User' },
      app_metadata: {},
      aud: 'authenticated',
      created_at: '2026-06-01T00:00:00Z',
    },
  };
}
