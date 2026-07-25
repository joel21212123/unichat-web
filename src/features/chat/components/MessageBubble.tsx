import { useEffect, useRef, useState } from 'react';
import { Avatar } from '../../../shared/components/Avatar';
import { ReplyIcon, EditIcon, TrashIcon } from '../../../shared/components/Icon';
import { timeOfDay } from '../../../shared/utils/time';
import type { ChatMessage, MediaInfo, UserMini } from '../model';
import { fileExtension, fileTypeLabel, formatFileSize } from '../model';
import { PollBubble } from './PollBubble';
import type { VotoInfo } from '../service';

const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

function MentionText({ text, mentionIds, users, isMine }: {
  text: string;
  mentionIds: string[];
  users: Record<string, UserMini>;
  isMine: boolean;
}) {
  const names = mentionIds.map((id) => users[id]?.nombre).filter((name): name is string => !!name);
  if (!names.length) return <>{text}</>;
  const escaped = names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(@(?:${escaped.join('|')}))`, 'g');
  return <>{text.split(regex).map((part, index) => (
    part.startsWith('@') && names.includes(part.slice(1))
      ? <span key={`${part}-${index}`} className={`rounded px-1 py-0.5 font-semibold ${isMine ? 'bg-white/20 text-white' : 'bg-[var(--c-primary-soft)] text-[var(--c-primary)]'}`}>{part}</span>
      : part
  ))}</>;
}

/** 5 minutos en ms para saber si un mensaje propio se puede editar/eliminar */
function canEditDelete(createdAt: string): boolean {
  return (Date.now() - new Date(createdAt).getTime()) < 5 * 60 * 1000;
}

interface Props {
  message: ChatMessage;
  sender?: UserMini;
  isMine: boolean;
  showAvatar: boolean;
  showHeader: boolean;
  /** emoji → lista de userIds que reaccionaron con ese emoji en este mensaje */
  reactions?: Record<string, string[]>;
  /** lista de userIds que leyeron este mensaje */
  readBy?: string[];
  myId?: string | null;
  onReact?: (emoji: string) => void;
  /** Mapa de usuarios para mostrar el nombre del remitente citado */
  users?: Record<string, UserMini>;
  onReply?: (message: ChatMessage) => void;
  /** Votos de la encuesta (solo si el mensaje tiene poll) */
  pollVotes?: VotoInfo[];
  onVote?: (opcionIdx: number) => void;
  onEdit?: (messageId: string) => void;
  onDelete?: (messageId: string) => void;
}

export function MessageBubble({
  message, sender, isMine, showAvatar, showHeader,
  reactions = {}, readBy = [], myId, onReact, users = {}, onReply,
  pollVotes = [], onVote,
  onEdit, onDelete,
}: Props) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  // Cerrar el selector al hacer clic fuera
  useEffect(() => {
    if (!pickerOpen) return;
    const handler = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [pickerOpen]);

  if (message.tipo === 'sistema') {
    return (
      <div className="my-2 text-center">
        <span className="rounded-full bg-[var(--c-bg-raised)] px-3 py-1 text-xs text-[var(--c-text-subtle)]">
          {message.text}
        </span>
      </div>
    );
  }

  // Reacciones agrupadas: [{ emoji, count, isMine }]
  const reactionList = Object.entries(reactions)
    .filter(([, uids]) => uids.length > 0)
    .map(([emoji, uids]) => ({
      emoji,
      count: uids.length,
      isMine: uids.includes(myId ?? ''),
    }));

  // ✓✓ coloreado si alguien más (que no sea yo) leyó el mensaje
  const othersRead = readBy.filter((id) => id !== myId).length > 0;
  const hasMedia   = !!message.media;
  const hasPoll    = !!message.poll;
  const hasSticker = !!message.sticker;
  const isDeleted  = !!message.eliminadoAt;
  const isEdited   = !!message.editadoAt && !message.eliminadoAt;
  const showOwnActions = isMine && !message.pending && !hasPoll && canEditDelete(message.createdAt) && !isDeleted;
  return (
    <div className={`group flex w-full gap-3 ${isMine ? 'flex-row-reverse' : ''}`}>

      {/* Avatar */}
      <div className="w-9 flex-none">
        {showAvatar && (
          <Avatar name={sender?.nombre ?? 'Usuario'} url={sender?.avatarUrl} size={36} />
        )}
      </div>

      {/* Contenido de la burbuja */}
      <div className={`flex min-w-0 max-w-[72%] flex-col ${isMine ? 'items-end' : 'items-start'}`}>

        {/* Nombre + hora (solo para mensajes de otros, primer mensaje del bloque) */}
        {showHeader && !isMine && (
          <div className="mb-1 flex items-center gap-2 text-xs">
            <span className="font-medium text-[var(--c-text)]">
              {sender?.nombre ?? 'Usuario'}
            </span>
            <span className="text-[var(--c-text-subtle)]">{timeOfDay(message.createdAt)}</span>
          </div>
        )}

        {/* Sticker — sin fondo de burbuja */}
        {hasSticker ? (
          <img
            src={message.sticker!.url}
            alt={message.sticker!.nombre ?? 'Sticker'}
            title={message.sticker!.nombre ?? undefined}
            loading="lazy"
            className={[
              'h-40 w-40 object-contain drop-shadow-md transition-transform hover:scale-105 active:scale-95',
              message.pending ? 'opacity-60' : '',
            ].join(' ')}
          />
        ) : (
        /* Burbuja normal */
        <div
          className={[
            'rounded-2xl text-[15px] leading-relaxed overflow-hidden',
            (hasMedia || hasPoll) && !message.replyTo ? 'min-w-[220px] max-w-full' : 'px-4 py-2 whitespace-pre-wrap break-words',
            isMine
              ? 'bg-[var(--c-primary)] text-white rounded-br-md shadow-[0_8px_30px_-15px_var(--c-primary-glow)]'
              : 'bg-[var(--c-bg-raised)] text-[var(--c-text)] rounded-bl-md',
            message.pending ? 'opacity-60' : '',
            isDeleted ? 'italic opacity-50' : '',
          ].join(' ')}
        >
          {/* Bloque de cita (reply) */}
          {message.replyTo && (
            <div className={[
              'mb-2 rounded-lg border-l-[3px] px-3 py-1.5 text-[13px]',
              isMine
                ? 'border-white/60 bg-white/15'
                : 'border-[var(--c-primary)] bg-[var(--c-primary-soft)]',
            ].join(' ')}>
              <p className={`mb-0.5 text-[11px] font-semibold ${isMine ? 'text-white/80' : 'text-[var(--c-primary)]'}`}>
                {users[message.replyTo.remitenteId ?? '']?.nombre ?? 'Usuario'}
              </p>
              <p className={`line-clamp-2 ${isMine ? 'text-white/70' : 'text-[var(--c-text-muted)]'}`}>
                {message.replyTo.text || '📎 Archivo'}
              </p>
            </div>
          )}
          {hasPoll
            ? <PollBubble
                poll={message.poll!}
                votes={pollVotes}
                myId={myId}
                isMine={isMine}
                pending={message.pending}
                onVote={onVote}
              />
            : hasMedia
              ? <MediaContent media={message.media!} isMine={isMine} />
              : <MentionText text={message.text} mentionIds={message.mentionIds ?? []} users={users} isMine={isMine} />}
        </div>
        )}

        {/* Pills de reacciones */}
        {reactionList.length > 0 && (
          <div className={`mt-1 flex flex-wrap gap-1 ${isMine ? 'justify-end' : ''}`}>
            {reactionList.map(({ emoji, count, isMine: mine }) => (
              <button
                key={emoji}
                onClick={() => onReact?.(emoji)}
                title={mine ? 'Quitar reacción' : 'Reaccionar'}
                className={[
                  'flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs transition-all',
                  mine
                    ? 'border border-[var(--c-primary)] bg-[var(--c-primary)]/10 text-[var(--c-primary)]'
                    : 'border border-[var(--c-border)] bg-[var(--c-bg-raised)] text-[var(--c-text-muted)] hover:border-[var(--c-primary)]/40',
                ].join(' ')}
              >
                <span>{emoji}</span>
                <span className="font-semibold">{count}</span>
              </button>
            ))}
          </div>
        )}

        {/* Hora + estado de lectura */}
        <div className={`mt-1 flex items-center gap-1 px-1 text-[10px] text-[var(--c-text-subtle)] ${isMine ? 'flex-row-reverse' : ''}`}>
          {message.pending
            ? <span>Enviando…</span>
            : isMine
              ? <span>{timeOfDay(message.createdAt)}</span>
              : null}
          {isMine && !message.pending && (
            <>
              {isEdited && !isDeleted && (
                <span className="text-[var(--c-text-subtle)] italic">(editado)</span>
              )}
              <span
                className={`font-bold leading-none ${othersRead ? 'text-[var(--c-primary)]' : 'text-[var(--c-text-subtle)]'}`}
                title={othersRead ? 'Leído' : 'Enviado'}
              >
                {othersRead ? '✓✓' : '✓'}
              </span>
            </>
          )}
        </div>
      </div>

	      {/* Acciones al hover: responder + reaccionar + editar + eliminar */}
	      {!message.pending && (onReact || onReply || showOwnActions) && (
	        <div className={`flex items-center gap-0.5 self-center opacity-0 transition-opacity group-hover:opacity-100 ${isMine ? 'flex-row-reverse' : ''}`}>

	          {/* Botón responder */}
	          {onReply && (
	            <button
	              onClick={() => onReply(message)}
	              title="Responder"
	              className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--c-bg-raised)] text-[var(--c-text-muted)] shadow-sm transition-all hover:scale-110 hover:bg-[var(--c-bg-soft)] hover:text-[var(--c-text)]"
	            >
	              <ReplyIcon size={14} />
	            </button>
	          )}

	          {/* Botones editar / eliminar (solo mensajes propios, <5 min) */}
	          {showOwnActions && (
	            <>
	              {onEdit && (
	                <button
	                  onClick={() => onEdit(message.id)}
	                  title="Editar mensaje"
	                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--c-bg-raised)] text-[var(--c-text-muted)] shadow-sm transition-all hover:scale-110 hover:bg-[var(--c-bg-soft)] hover:text-[var(--c-primary)]"
	                >
	                  <EditIcon size={13} />
	                </button>
	              )}
	              {onDelete && (
	                <button
	                  onClick={() => onDelete(message.id)}
	                  title="Eliminar mensaje"
	                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--c-bg-raised)] text-[var(--c-text-muted)] shadow-sm transition-all hover:scale-110 hover:bg-[var(--c-bg-soft)] hover:text-[var(--c-danger)]"
	                >
	                  <TrashIcon size={13} />
	                </button>
	              )}
	            </>
	          )}

	          {/* Botón reacción con picker */}
	          {onReact && (
	            <div ref={pickerRef} className="relative flex items-center">
	              <button
	                onClick={() => setPickerOpen((o) => !o)}
	                title="Reaccionar"
	                className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--c-bg-raised)] text-sm shadow-sm transition-all hover:scale-110 hover:bg-[var(--c-bg-soft)]"
	              >
	                😊
	              </button>

	              {pickerOpen && (
	                <div
	                  className={`absolute top-9 z-30 flex gap-0.5 rounded-xl border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-1.5 shadow-xl ${isMine ? 'right-0' : 'left-0'}`}
	                >
	                  {EMOJIS.map((e) => (
	                    <button
	                      key={e}
	                      onClick={() => { onReact(e); setPickerOpen(false); }}
	                      className="flex h-8 w-8 items-center justify-center rounded-lg text-base transition-transform hover:scale-125 hover:bg-[var(--c-bg-raised)]"
	                    >
	                      {e}
	                    </button>
	                  ))}
	                </div>
	              )}
	            </div>
	          )}
	        </div>
	      )}
    </div>
  );
}

// ── Contenido multimedia ──────────────────────────────────────────────────────

function MediaContent({ media, isMine }: { media: MediaInfo; isMine: boolean }) {
  const { url, nombre, size, mediaType } = media;

  if (mediaType === 'imagen') {
    return (
      <img
        src={url}
        alt={nombre}
        loading="lazy"
        onClick={() => window.open(url, '_blank')}
        className="block max-h-72 w-full cursor-pointer object-cover transition-opacity hover:opacity-90"
      />
    );
  }

  if (mediaType === 'video') {
    return (
      <video
        src={url}
        controls
        preload="metadata"
        className="block max-h-72 w-full bg-black"
      />
    );
  }

  if (mediaType === 'audio') {
    return (
      <div className="flex flex-col gap-2 px-4 py-3">
        <p className="truncate text-sm font-medium">{nombre}</p>
        <audio src={url} controls className="w-full" style={{ minWidth: 220 }} />
        <p className={`text-xs ${isMine ? 'text-white/70' : 'text-[var(--c-text-subtle)]'}`}>
          {formatFileSize(size)}
        </p>
      </div>
    );
  }

  // Documento genérico — tarjeta previa estilo mensajería y descarga directa.
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      download={nombre}
      className="flex min-w-[250px] items-center gap-3 px-4 py-3 transition-opacity hover:opacity-80"
    >
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${isMine ? 'bg-white/20' : 'bg-[var(--c-primary-soft)]'}`}>
        <span className={`max-w-10 truncate rounded px-1.5 py-1 text-[10px] font-bold ${isMine ? 'bg-white text-[var(--c-primary)]' : 'bg-[var(--c-primary)] text-white'}`}>
          {fileExtension(nombre)}
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{nombre}</p>
        <p className={`text-xs ${isMine ? 'text-white/70' : 'text-[var(--c-text-subtle)]'}`}>
          {fileTypeLabel(nombre, media.mimeType)} · {formatFileSize(size)}
        </p>
      </div>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-current/20 text-base opacity-80">↓</span>
    </a>
  );
}
