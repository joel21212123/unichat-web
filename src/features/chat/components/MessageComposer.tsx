import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Button } from '../../../shared/components/Button';
import { XIcon, MicIcon, StopCircleIcon, ReplyIcon } from '../../../shared/components/Icon';
import { fileExtension, fileTypeLabel, formatFileSize, mediaTypeFromMime } from '../model';
import type { ReplyInfo } from '../model';
import type { UserMini } from '../model';
import { PollCreatorModal } from './PollCreatorModal';
import { StickerPanel } from '../../sticker/StickerPanel';
import type { StickerItem } from '../../sticker/service';

const ACCEPTED = 'image/*,video/*,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.rar';
const MAX_MB   = 50;

interface Props {
  onSend:      (text: string, replyTo?: ReplyInfo, mentionIds?: string[]) => Promise<void> | void;
  onSendMedia: (file: File)                        => Promise<void> | void;
  onSendPoll?: (pregunta: string, opciones: string[]) => Promise<void> | void;
  onSendSticker?: (stickerId: string, packId: string, imagenUrl: string, nombre?: string) => Promise<void> | void;
  /** ID del usuario actual — requerido para mostrar el panel de stickers */
  userId?: string;
  disabled?: boolean;
  sending?:  boolean;
  scanning?: boolean;
  /** Mensaje al que se está respondiendo */
  replyTo?:       ReplyInfo & { senderName?: string } | null;
  onCancelReply?: () => void;
  mentionableUsers?: UserMini[];
}

export function MessageComposer({
  onSend, onSendMedia, onSendPoll, onSendSticker, userId,
  disabled, sending, scanning, replyTo, onCancelReply, mentionableUsers = [],
}: Props) {
  const [text, setText]               = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [fileError, setFileError]     = useState<string | null>(null);
  const [pollOpen, setPollOpen]       = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionStart, setMentionStart] = useState(-1);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [mentionIds, setMentionIds] = useState<string[]>([]);
  const textareaRef  = useRef<HTMLTextAreaElement>(null);
  const fileRef      = useRef<HTMLInputElement>(null);
  const stickerRef   = useRef<HTMLDivElement>(null);

  // Cerrar el panel de stickers al hacer clic fuera
  useEffect(() => {
    if (!stickerOpen) return;
    const handler = (e: MouseEvent) => {
      if (stickerRef.current && !stickerRef.current.contains(e.target as Node)) {
        setStickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [stickerOpen]);

  // ── Grabación de voz ──────────────────────────────────────────────────────
  const [recording, setRecording]     = useState(false);
  const [recSeconds, setRecSeconds]   = useState(0);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef   = useRef<Blob[]>([]);
  const timerRef    = useRef<ReturnType<typeof setInterval> | null>(null);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/ogg';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const ext  = mimeType.includes('webm') ? 'webm' : 'ogg';
        const file = new File([blob], `voz-${Date.now()}.${ext}`, { type: mimeType });
        void onSendMedia(file);
      };
      recorder.start();
      mediaRecRef.current = recorder;
      setRecording(true);
      setRecSeconds(0);
      timerRef.current = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch {
      setFileError('No se pudo acceder al micrófono. Verifica los permisos.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    mediaRecRef.current?.stop();
    setRecording(false);
    setRecSeconds(0);
  };

  // Limpieza si el componente se desmonta mientras graba
  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (mediaRecRef.current?.state === 'recording') mediaRecRef.current.stop();
  }, []);

  /** Auto-resize textarea */
  useEffect(() => {
    const el = textareaRef.current; if (!el) return;
    el.style.height = '0px';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  }, [text]);

  // Focus en textarea cuando se activa reply
  useEffect(() => {
    if (replyTo) textareaRef.current?.focus();
  }, [replyTo]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (file.size > MAX_MB * 1024 * 1024) {
      setFileError(`El archivo supera los ${MAX_MB} MB permitidos.`);
      return;
    }
    setFileError(null);
    setPendingFile(file);
  };

  const submit = async () => {
    if (disabled || sending || scanning || recording) return;

    if (pendingFile) {
      const f = pendingFile;
      setPendingFile(null);
      await onSendMedia(f);
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) return;
    const reply = replyTo ?? undefined;
    const activeMentionIds = mentionIds.filter((id) => {
      const member = mentionableUsers.find((candidate) => candidate.id === id);
      return !!member && text.includes(`@${member.nombre}`);
    });
    setText('');
    setMentionIds([]);
    setMentionQuery(null);
    onCancelReply?.();
    await onSend(trimmed, reply, activeMentionIds);
  };

  const mentionMatches = mentionQuery === null ? [] : mentionableUsers
    .filter((member) => {
      const query = mentionQuery.toLocaleLowerCase('es');
      return member.nombre.toLocaleLowerCase('es').includes(query)
        || member.handle?.toLocaleLowerCase('es').includes(query);
    })
    .slice(0, 8);

  const updateMentionQuery = (value: string, cursor: number) => {
    const beforeCursor = value.slice(0, cursor);
    const match = beforeCursor.match(/(?:^|\s)@([^\s@]*)$/);
    if (!match) {
      setMentionQuery(null);
      return;
    }
    setMentionStart(cursor - match[1].length - 1);
    setMentionQuery(match[1]);
    setMentionIndex(0);
  };

  const selectMention = (member: UserMini) => {
    const textarea = textareaRef.current;
    const cursor = textarea?.selectionStart ?? text.length;
    const nextText = `${text.slice(0, mentionStart)}@${member.nombre} ${text.slice(cursor)}`;
    const nextCursor = mentionStart + member.nombre.length + 2;
    setText(nextText);
    setMentionIds((current) => current.includes(member.id) ? current : [...current, member.id]);
    setMentionQuery(null);
    requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionQuery !== null && mentionMatches.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const direction = e.key === 'ArrowDown' ? 1 : -1;
        setMentionIndex((current) => (current + direction + mentionMatches.length) % mentionMatches.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        selectMention(mentionMatches[mentionIndex] ?? mentionMatches[0]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMentionQuery(null);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submit();
    }
  };

  const mediaType = pendingFile ? mediaTypeFromMime(pendingFile.type) : null;

  const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="border-t border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-4">
      <div className="mx-auto max-w-3xl space-y-2">

        {/* Barra de reply */}
        {replyTo && (
          <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--c-primary)]/30 bg-[var(--c-primary-soft)] px-3 py-2">
            <ReplyIcon size={14} className="flex-none text-[var(--c-primary)]" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-[var(--c-primary)]">
                Respondiendo a {replyTo.senderName ?? 'Usuario'}
              </p>
              <p className="truncate text-[11px] text-[var(--c-text-muted)]">
                {replyTo.text || '📎 Archivo'}
              </p>
            </div>
            <button
              onClick={onCancelReply}
              className="flex-none rounded p-0.5 text-[var(--c-text-subtle)] hover:text-[var(--c-danger)] transition-colors"
              title="Cancelar respuesta"
            >
              <XIcon size={13} />
            </button>
          </div>
        )}

        {/* Preview del archivo adjunto */}
        {pendingFile && (
          <div className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-3 py-2">
            {mediaType === 'imagen' && (
              <img
                src={URL.createObjectURL(pendingFile)}
                alt="preview"
                className="h-12 w-12 rounded object-cover"
              />
            )}
            {mediaType !== 'imagen' && (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[var(--c-primary-soft)]">
                {mediaType === 'video' || mediaType === 'audio' ? (
                  <span className="text-2xl">{mediaType === 'video' ? '🎬' : '🎵'}</span>
                ) : (
                  <span className="max-w-10 truncate rounded bg-[var(--c-primary)] px-1.5 py-1 text-[10px] font-bold text-white">
                    {fileExtension(pendingFile.name)}
                  </span>
                )}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{pendingFile.name}</p>
              <p className="text-xs text-[var(--c-text-subtle)]">
                {fileTypeLabel(pendingFile.name, pendingFile.type)} · {formatFileSize(pendingFile.size)}
              </p>
            </div>
            <button
              onClick={() => setPendingFile(null)}
              className="rounded p-1 text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-soft)] hover:text-[var(--c-danger)]"
              title="Quitar archivo"
            >
              <XIcon size={14} />
            </button>
          </div>
        )}

        {/* Error de archivo / micrófono */}
        {fileError && (
          <p className="text-xs text-[var(--c-danger)]">{fileError}</p>
        )}

        {/* Indicador de grabación de voz */}
        {recording && (
          <div className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft,#fee2e2)] px-3 py-2">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--c-danger)]" />
            <p className="flex-1 text-sm font-medium text-[var(--c-danger)]">
              Grabando… {fmtTime(recSeconds)}
            </p>
            <button
              onClick={stopRecording}
              title="Detener grabación"
              className="flex items-center gap-1.5 rounded-md bg-[var(--c-danger)] px-3 py-1 text-xs font-medium text-white hover:opacity-90 transition-opacity"
            >
              <StopCircleIcon size={13} />
              Detener y enviar
            </button>
          </div>
        )}

        {/* Modal de encuesta */}
        {pollOpen && onSendPoll && (
          <PollCreatorModal
            onConfirm={(pregunta, opciones) => {
              setPollOpen(false);
              void onSendPoll(pregunta, opciones);
            }}
            onClose={() => setPollOpen(false)}
          />
        )}

        {/* Fila del compositor */}
        {!recording && (
          <div className="flex items-end gap-3">
            {/* Botón adjuntar */}
            <button
              onClick={() => fileRef.current?.click()}
              disabled={disabled}
              title="Adjuntar archivo (máx. 50 MB)"
              className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--c-border)] bg-[var(--c-bg-raised)] text-lg text-[var(--c-text-muted)] transition-colors hover:border-[var(--c-primary)]/40 hover:text-[var(--c-primary)] disabled:opacity-40"
            >
              📎
            </button>
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPTED}
              onChange={handleFileChange}
              className="hidden"
            />

            {/* Botón micrófono */}
            <button
              onClick={() => void startRecording()}
              disabled={disabled || !!pendingFile}
              title="Grabar nota de voz"
              className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--c-border)] bg-[var(--c-bg-raised)] text-[var(--c-text-muted)] transition-colors hover:border-[var(--c-primary)]/40 hover:text-[var(--c-primary)] disabled:opacity-40"
            >
              <MicIcon size={16} />
            </button>

            {/* Botón encuesta */}
            {onSendPoll && (
              <button
                onClick={() => setPollOpen(true)}
                disabled={disabled}
                title="Crear encuesta"
                className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--c-border)] bg-[var(--c-bg-raised)] text-lg text-[var(--c-text-muted)] transition-colors hover:border-[var(--c-primary)]/40 hover:text-[var(--c-primary)] disabled:opacity-40"
              >
                📊
              </button>
            )}

            {/* Botón stickers */}
            {onSendSticker && userId && (
              <div ref={stickerRef} className="relative mb-0.5">
                <button
                  onClick={() => setStickerOpen((o) => !o)}
                  disabled={disabled}
                  title="Stickers"
                  className={[
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-[var(--c-bg-raised)] text-lg transition-colors disabled:opacity-40',
                    stickerOpen
                      ? 'border-[var(--c-primary)]/60 text-[var(--c-primary)]'
                      : 'border-[var(--c-border)] text-[var(--c-text-muted)] hover:border-[var(--c-primary)]/40 hover:text-[var(--c-primary)]',
                  ].join(' ')}
                >
                  🏷️
                </button>
                {stickerOpen && (
                  <StickerPanel
                    userId={userId}
                    onSend={(sticker: StickerItem) => {
                      setStickerOpen(false);
                      void onSendSticker(sticker.id, sticker.packId, sticker.imagenUrl, sticker.nombre ?? undefined);
                    }}
                    onClose={() => setStickerOpen(false)}
                  />
                )}
              </div>
            )}

            {/* Área de texto */}
            <div className="relative flex flex-1 items-end gap-2 rounded-[var(--radius-lg)] border border-[var(--c-border)] bg-[var(--field-bg)] px-4 py-2.5 transition-[border-color,box-shadow] duration-200 focus-within:border-[var(--c-primary)] focus-within:shadow-[var(--field-shadow-focus)]">
              {mentionQuery !== null && mentionMatches.length > 0 && (
                <div className="absolute bottom-[calc(100%+8px)] left-0 z-40 max-h-64 w-full overflow-y-auto rounded-xl border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-1.5 shadow-2xl">
                  <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--c-text-subtle)]">Mencionar a</p>
                  {mentionMatches.map((member, index) => (
                    <button
                      key={member.id}
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectMention(member)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left ${index === mentionIndex ? 'bg-[var(--c-primary-soft)] text-[var(--c-primary)]' : 'hover:bg-[var(--c-bg-raised)]'}`}
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--c-primary-soft)] text-xs font-semibold">{member.nombre.slice(0, 1).toUpperCase()}</span>
                      <span className="min-w-0"><span className="block truncate text-sm font-medium">{member.nombre}</span>{member.handle && <span className="block truncate text-[11px] text-[var(--c-text-subtle)]">@{member.handle}</span>}</span>
                    </button>
                  ))}
                </div>
              )}
              <textarea
                ref={textareaRef}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  updateMentionQuery(e.target.value, e.target.selectionStart);
                }}
                onKeyDown={onKey}
                rows={1}
                placeholder={
                  pendingFile
                    ? 'Añade un mensaje al adjunto… (opcional)'
                    : 'Escribe un mensaje… (Enter para enviar, Shift+Enter para nueva línea)'
                }
                disabled={disabled}
                className="flex-1 resize-none bg-transparent text-[15px] text-[var(--c-text)] placeholder:text-[var(--c-text-subtle)] focus:outline-none"
              />
            </div>

            <Button
              onClick={submit}
              disabled={(!text.trim() && !pendingFile) || disabled || scanning || sending}
              loading={sending || scanning}
              size="md"
            >
              {scanning ? 'Escaneando…' : sending ? 'Enviando…' : 'Enviar'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
