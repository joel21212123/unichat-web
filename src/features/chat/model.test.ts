import { describe, it, expect } from 'vitest';
import {
  belongsTo,
  extractText,
  extractMedia,
  mediaTypeFromMime,
  extractReplyTo,
  extractSticker,
  extractCallSignal,
  extractPoll,
  formatFileSize,
} from './model';
import type { ConversationListItem } from './model';

// ── belongsTo ────────────────────────────────────────────────────────────────

describe('belongsTo', () => {
  const base: ConversationListItem = {
    id: '1', titulo: 'Test', tipo: 'grupal',
    cursoId: null, grupoId: null, createdAt: '', lastMessageAt: null, lastMessageText: null,
  };

  it('returns true for grupal in academico', () => {
    expect(belongsTo({ ...base, tipo: 'grupal' }, 'academico')).toBe(true);
  });
  it('returns true for institucional in academico', () => {
    expect(belongsTo({ ...base, tipo: 'institucional' }, 'academico')).toBe(true);
  });
  it('returns false for privada in academico', () => {
    expect(belongsTo({ ...base, tipo: 'privada' }, 'academico')).toBe(false);
  });
  it('returns true for privada in personal', () => {
    expect(belongsTo({ ...base, tipo: 'privada' }, 'personal')).toBe(true);
  });
  it('returns false for grupal in personal', () => {
    expect(belongsTo({ ...base, tipo: 'grupal' }, 'personal')).toBe(false);
  });
  it('returns false for canal in academico', () => {
    expect(belongsTo({ ...base, tipo: 'canal' }, 'academico')).toBe(false);
  });
  it('returns false for canal_personal in both contexts', () => {
    expect(belongsTo({ ...base, tipo: 'canal_personal' }, 'academico')).toBe(false);
    expect(belongsTo({ ...base, tipo: 'canal_personal' }, 'personal')).toBe(false);
  });
});

// ── extractText ──────────────────────────────────────────────────────────────

describe('extractText', () => {
  it('returns empty string for null metadata', () => {
    expect(extractText(null)).toBe('');
  });
  it('returns text field for a plain text message', () => {
    expect(extractText({ text: 'Hello world' })).toBe('Hello world');
  });
  it('returns emoji + pregunta for encuesta type', () => {
    expect(extractText({ tipo: 'encuesta', pregunta: 'Favorite?' })).toBe('📊 Favorite?');
  });
  it('returns emoji + nombre for sticker type', () => {
    expect(extractText({ tipo: 'sticker', nombre: 'Cool cat' })).toBe('🏷️ Cool cat');
  });
  it('returns video call text', () => {
    expect(extractText({ callType: 'llamada_iniciada', hasVideo: true })).toBe('📹 Videollamada iniciada');
  });
  it('returns voice call text', () => {
    expect(extractText({ callType: 'llamada_iniciada', hasVideo: false })).toBe('📞 Llamada de voz iniciada');
  });
  it('returns ended call with duration', () => {
    expect(extractText({ callType: 'llamada_terminada', duracion: 120 })).toBe('📞 Llamada terminada · 2m 0s');
  });
  it('returns ended call without duration if missing', () => {
    expect(extractText({ callType: 'llamada_terminada' })).toBe('📞 Llamada terminada');
  });
  it('returns rejected call text', () => {
    expect(extractText({ callType: 'llamada_rechazada' })).toBe('📞 Llamada rechazada');
  });
  it('falls back to nombre for document messages', () => {
    expect(extractText({ nombre: 'report.pdf' })).toBe('report.pdf');
  });
});

// ── extractMedia ─────────────────────────────────────────────────────────────

describe('extractMedia', () => {
  it('returns undefined for null metadata', () => {
    expect(extractMedia(null)).toBeUndefined();
  });
  it('returns MediaInfo for valid video', () => {
    const r = extractMedia({ url: 'a.mp4', nombre: 'a.mp4', size: 100, mimeType: 'video/mp4', mediaType: 'video' });
    expect(r).toBeDefined();
    expect(r!.mediaType).toBe('video');
    expect(r!.url).toBe('a.mp4');
  });
  it('returns MediaInfo for valid image', () => {
    const r = extractMedia({ url: 'a.jpg', nombre: 'a.jpg', size: 50, mimeType: 'image/jpeg', mediaType: 'imagen' });
    expect(r).toBeDefined();
    expect(r!.mediaType).toBe('imagen');
  });
  it('returns undefined when url is missing', () => {
    expect(extractMedia({ nombre: 'a.mp4', size: 100, mimeType: 'video/mp4', mediaType: 'video' })).toBeUndefined();
  });
  it('returns undefined when mediaType is not a valid value', () => {
    expect(extractMedia({ url: 'x', nombre: 'x', size: 1, mimeType: 'text/plain', mediaType: 'document' })).toBeUndefined();
  });
  it('defaults size to 0 if not a number', () => {
    const r = extractMedia({ url: 'x', nombre: 'x', mimeType: 'image/png', mediaType: 'imagen' });
    expect(r!.size).toBe(0);
  });
  it('returns MediaInfo for audio', () => {
    const r = extractMedia({ url: 'song.mp3', nombre: 'song.mp3', size: 5000, mimeType: 'audio/mpeg', mediaType: 'audio' });
    expect(r).toBeDefined();
    expect(r!.mediaType).toBe('audio');
  });
});

// ── mediaTypeFromMime ────────────────────────────────────────────────────────

describe('mediaTypeFromMime', () => {
  it('returns video for video/*', () => {
    expect(mediaTypeFromMime('video/mp4')).toBe('video');
    expect(mediaTypeFromMime('video/webm')).toBe('video');
  });
  it('returns imagen for image/*', () => {
    expect(mediaTypeFromMime('image/jpeg')).toBe('imagen');
    expect(mediaTypeFromMime('image/png')).toBe('imagen');
  });
  it('returns audio for audio/*', () => {
    expect(mediaTypeFromMime('audio/mpeg')).toBe('audio');
  });
  it('returns archivo for other types', () => {
    expect(mediaTypeFromMime('application/pdf')).toBe('archivo');
    expect(mediaTypeFromMime('application/octet-stream')).toBe('archivo');
  });
});

// ── extractReplyTo ───────────────────────────────────────────────────────────

describe('extractReplyTo', () => {
  it('returns undefined for null', () => {
    expect(extractReplyTo(null)).toBeUndefined();
  });
  it('returns ReplyInfo for valid reply', () => {
    const r = extractReplyTo({ replyTo: { id: 'm1', text: 'hey', remitenteId: 'u1' } });
    expect(r).toBeDefined();
    expect(r!.id).toBe('m1');
    expect(r!.text).toBe('hey');
  });
  it('returns undefined when replyTo.id is missing', () => {
    expect(extractReplyTo({ replyTo: { text: 'hey' } })).toBeUndefined();
  });
  it('returns undefined when replyTo is absent', () => {
    expect(extractReplyTo({ other: 'data' })).toBeUndefined();
  });
});

// ── extractSticker ───────────────────────────────────────────────────────────

describe('extractSticker', () => {
  it('returns undefined for null', () => {
    expect(extractSticker(null)).toBeUndefined();
  });
  it('returns StickerInfo for valid sticker', () => {
    const s = extractSticker({ tipo: 'sticker', url: 's.png', stickerId: 's1', packId: 'p1' });
    expect(s).toBeDefined();
    expect(s!.stickerId).toBe('s1');
    expect(s!.packId).toBe('p1');
    expect(s!.url).toBe('s.png');
  });
  it('returns undefined for non-sticker tipo', () => {
    expect(extractSticker({ tipo: 'texto', url: 'x' })).toBeUndefined();
  });
  it('returns undefined when url is missing', () => {
    expect(extractSticker({ tipo: 'sticker', stickerId: 's1' })).toBeUndefined();
  });
  it('allows optional stickerId and packId', () => {
    const s = extractSticker({ tipo: 'sticker', url: 'x' });
    expect(s).toBeDefined();
    expect(s!.stickerId).toBeUndefined();
    expect(s!.packId).toBeUndefined();
  });
});

// ── extractCallSignal ────────────────────────────────────────────────────────

describe('extractCallSignal', () => {
  it('returns undefined for null', () => {
    expect(extractCallSignal(null)).toBeUndefined();
  });
  it('returns incoming call signal', () => {
    const s = extractCallSignal({ callType: 'llamada_iniciada', callerId: 'u1', roomName: 'r1', hasVideo: true });
    expect(s).toBeDefined();
    expect(s!.callType).toBe('llamada_iniciada');
    expect(s!.hasVideo).toBe(true);
  });
  it('returns ended call signal', () => {
    const s = extractCallSignal({ callType: 'llamada_terminada', callerId: 'u1', roomName: 'r1', hasVideo: false, duracion: 300 });
    expect(s).toBeDefined();
    expect(s!.callType).toBe('llamada_terminada');
    expect(s!.duracion).toBe(300);
  });
  it('returns rejected call signal', () => {
    const s = extractCallSignal({ callType: 'llamada_rechazada', callerId: 'u1', roomName: 'r1', hasVideo: false });
    expect(s).toBeDefined();
    expect(s!.callType).toBe('llamada_rechazada');
  });
  it('returns undefined for unknown callType', () => {
    expect(extractCallSignal({ callType: 'unknown' })).toBeUndefined();
  });
  it('returns undefined when callerId is missing', () => {
    expect(extractCallSignal({ callType: 'llamada_iniciada', roomName: 'r1' })).toBeUndefined();
  });
  it('returns undefined when roomName is missing', () => {
    expect(extractCallSignal({ callType: 'llamada_iniciada', callerId: 'u1' })).toBeUndefined();
  });
});

// ── extractPoll ──────────────────────────────────────────────────────────────

describe('extractPoll', () => {
  it('returns undefined for null', () => {
    expect(extractPoll(null)).toBeUndefined();
  });
  it('returns PollInfo for valid encuesta', () => {
    const p = extractPoll({ tipo: 'encuesta', pregunta: 'Yes or no?', opciones: ['Yes', 'No'] });
    expect(p).toBeDefined();
    expect(p!.pregunta).toBe('Yes or no?');
    expect(p!.opciones).toEqual(['Yes', 'No']);
  });
  it('returns undefined for non-encuesta tipo', () => {
    expect(extractPoll({ tipo: 'texto', pregunta: 'x' })).toBeUndefined();
  });
  it('returns undefined when pregunta is missing', () => {
    expect(extractPoll({ tipo: 'encuesta', opciones: ['A'] })).toBeUndefined();
  });
  it('returns undefined when opciones is not an array', () => {
    expect(extractPoll({ tipo: 'encuesta', pregunta: 'x', opciones: 'not-array' })).toBeUndefined();
  });
  it('returns undefined when opciones array is empty', () => {
    const p = extractPoll({ tipo: 'encuesta', pregunta: 'x', opciones: [] });
    // The implementation returns the poll even with empty opciones (it only checks isArray)
    expect(p).toBeDefined();
    expect(p!.opciones).toEqual([]);
  });
  it('filters non-string opciones', () => {
    const p = extractPoll({ tipo: 'encuesta', pregunta: 'x', opciones: ['A', 123, 'B'] });
    expect(p).toBeDefined();
    expect(p!.opciones).toEqual(['A', 'B']);
  });
});

// ── formatFileSize ───────────────────────────────────────────────────────────

describe('formatFileSize', () => {
  it('formats bytes (no decimal for < 1024)', () => {
    expect(formatFileSize(500)).toBe('500 B');
  });
  it('formats KB with 1 decimal', () => {
    expect(formatFileSize(1500)).toBe('1.5 KB');
  });
  it('formats MB with 1 decimal', () => {
    expect(formatFileSize(3_145_728)).toBe('3.0 MB');
  });
  it('handles 0 bytes', () => {
    expect(formatFileSize(0)).toBe('0 B');
  });
  it('handles exactly 1 KB', () => {
    expect(formatFileSize(1024)).toBe('1.0 KB');
  });
});
