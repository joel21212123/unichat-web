import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSession } from '../../../app/providers/SessionProvider';
import { useCall } from '../../../app/providers/CallProvider';
import { useMessages } from '../hooks';
import { MessageList } from '../components/MessageList';
import { MessageComposer } from '../components/MessageComposer';
import { listMyConversations } from '../service';
import type { ChatMessage, ConversationListItem, ReplyInfo } from '../model';
import {
  getChannelInfo, buildInviteUrl,
  getDmOtherMemberId,
} from '../../personal/service';
import type { ChannelInfo } from '../../personal/service';
import { ChannelSettingsModal } from '../../personal/components/ChannelSettingsModal';
import {
  HashIcon, LinkIcon, CheckIcon, SettingsIcon, PhoneIcon, VideoIcon,
} from '../../../shared/components/Icon';

export function ChatPage() {
  const { id: conversationId } = useParams<{ id: string }>();
  const { user } = useSession();
  const {
    messages, users, mentionUsers, loading, sending, scanning, error,
    send, sendMedia, sendPoll, sendSticker,
    editMessage, deleteMessage,
    reactions, readBy, toggleReaction, votes, voteOnPoll,
  } = useMessages(conversationId ?? null);

  // ── Llamadas 1:1 (delegadas al CallProvider global) ──────────────────────
  const { phase: callPhase, startCall } = useCall();

  const [meta,         setMeta]         = useState<ConversationListItem | null>(null);
  const [channelInfo,  setChannelInfo]  = useState<ChannelInfo | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copied,       setCopied]       = useState(false);
  const [replyTo,      setReplyTo]      = useState<(ReplyInfo & { senderName?: string }) | null>(null);
  const [otherUserId,  setOtherUserId]  = useState<string | null>(null);

  // Carga los metadatos básicos de la conversación
  useEffect(() => {
    if (!conversationId) { setMeta(null); setChannelInfo(null); return; }
    setReplyTo(null);
    setOtherUserId(null);
    let active = true;
    listMyConversations()
      .then((all) => { if (active) setMeta(all.find((c) => c.id === conversationId) ?? null); })
      .catch(() => { if (active) setMeta(null); });
    return () => { active = false; };
  }, [conversationId]);

  // Carga el ID del otro participante cuando es un DM (para iniciar llamadas)
  useEffect(() => {
    if (!conversationId || !user || meta?.tipo !== 'privada' || meta?.titulo === 'Mensajes guardados') {
      setOtherUserId(null);
      return;
    }
    let active = true;
    getDmOtherMemberId(conversationId, user.id)
      .then((id) => { if (active) setOtherUserId(id); })
      .catch(() => { if (active) setOtherUserId(null); });
    return () => { active = false; };
  }, [conversationId, user, meta?.tipo, meta?.titulo]);

  // Canal personal — carga info adicional (invite_code, etc.)
  const loadChannelInfo = useCallback(async () => {
    if (!conversationId || meta?.tipo !== 'canal_personal') {
      setChannelInfo(null);
      return;
    }
    const info = await getChannelInfo(conversationId).catch(() => null);
    setChannelInfo(info);
  }, [conversationId, meta?.tipo]);

  useEffect(() => {
    let active = true;
    if (!conversationId || meta?.tipo !== 'canal_personal') {
      setChannelInfo(null);
      return () => { active = false; };
    }
    getChannelInfo(conversationId)
      .then((info) => { if (active) setChannelInfo(info); })
      .catch(() => { if (active) setChannelInfo(null); });
    return () => { active = false; };
  }, [conversationId, meta?.tipo]);

  // ── Handler de llamada saliente ───────────────────────────────────────────
  const handleStartCall = (hasVideo: boolean) => {
    if (!conversationId || !user || !otherUserId || callPhase !== 'idle') return;
    const other = users[otherUserId];
    void startCall({
      otherId:        otherUserId,
      otherName:      other?.nombre     ?? 'Usuario',
      otherAvatarUrl: other?.avatarUrl  ?? null,
      hasVideo,
      convId:         conversationId,
    });
  };

  const handleCopyInvite = async () => {
    if (!channelInfo?.inviteCode) return;
    await navigator.clipboard.writeText(buildInviteUrl(channelInfo.inviteCode));
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  if (!conversationId) return <EmptyState />;

  const isChannel = meta?.tipo === 'canal_personal';
  const isDm      = meta?.tipo === 'privada' && meta?.titulo !== 'Mensajes guardados';

  return (
    <div className="flex h-full flex-col">

      {/* ── Header ── */}
      <header className="flex items-center justify-between border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-5 py-3">
        <div className="flex items-center gap-2 min-w-0">
          {isChannel && <HashIcon size={16} className="flex-none text-[var(--c-text-subtle)]" />}
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold tracking-wide">
              {meta?.titulo ?? 'Conversación'}
            </h2>
            <p className="text-xs text-[var(--c-text-subtle)]">
              {isChannel
                ? `Canal personal · ${channelInfo?.memberCount ?? '…'} miembro${channelInfo?.memberCount !== 1 ? 's' : ''}`
                : (meta?.tipo === 'privada' ? 'Mensaje directo' : meta?.tipo ?? '—')}
            </p>
          </div>
        </div>

        {/* Botones de llamada — solo en DMs, solo cuando no hay llamada activa */}
        {isDm && otherUserId && callPhase === 'idle' && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => handleStartCall(false)}
              title="Llamada de voz"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-primary)] transition-colors"
            >
              <PhoneIcon size={16} />
            </button>
            <button
              onClick={() => handleStartCall(true)}
              title="Videollamada"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-primary)] transition-colors"
            >
              <VideoIcon size={16} />
            </button>
          </div>
        )}

        {/* Acciones del canal personal */}
        {isChannel && channelInfo && (
          <div className="flex items-center gap-1">
            {channelInfo.inviteActivo && (
              <button
                onClick={handleCopyInvite}
                title="Copiar link de invitación"
                className={[
                  'flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                  copied
                    ? 'text-[var(--c-success,#34d399)]'
                    : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
                ].join(' ')}
              >
                {copied
                  ? <><CheckIcon size={13} /> ¡Copiado!</>
                  : <><LinkIcon  size={13} /> Invitar</>
                }
              </button>
            )}
            <button
              onClick={() => setSettingsOpen(true)}
              title="Ajustes del canal"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)] transition-colors"
            >
              <SettingsIcon size={15} />
            </button>
          </div>
        )}
      </header>

      {error && (
        <div className="mx-6 mt-3 rounded-[var(--radius-md)] border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-2 text-xs text-[var(--c-danger)]">
          {error}
        </div>
      )}

      <MessageList
        messages={messages}
        users={users}
        myId={user?.id ?? null}
        loading={loading}
        reactions={reactions}
        readBy={readBy}
        onReact={toggleReaction}
        onReply={(msg: ChatMessage) => {
          const sender = msg.remitenteId ? users[msg.remitenteId] : undefined;
          setReplyTo({
            id: msg.id,
            text: msg.text,
            remitenteId: msg.remitenteId,
            senderName: sender?.nombre,
          });
        }}
        onEdit={(msgId) => {
          const msg = messages.find((m) => m.id === msgId);
          if (!msg) return;
          const newText = window.prompt('Editar mensaje:', msg.text);
          if (newText && newText.trim() !== msg.text) {
            void editMessage(msgId, newText);
          }
        }}
        onDelete={(msgId) => {
          if (window.confirm('¿Eliminar este mensaje?')) {
            void deleteMessage(msgId);
          }
        }}
        votes={votes}
        onVote={voteOnPoll}
      />
      <MessageComposer
        onSend={send}
        onSendMedia={sendMedia}
        onSendPoll={sendPoll}
        onSendSticker={sendSticker}
        userId={user?.id}
        mentionableUsers={mentionUsers}
        sending={sending}
        scanning={scanning}
        disabled={!conversationId}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
      />

      {/* Modal de ajustes del canal */}
      {settingsOpen && conversationId && user && (
        <ChannelSettingsModal
          conversacionId={conversationId}
          userId={user.id}
          onClose={() => setSettingsOpen(false)}
          onLeft={() => void loadChannelInfo()}
        />
      )}

      {/* Las llamadas entrantes/activas se gestionan globalmente en AppShell.
          No se montan aquí para que persistan al navegar entre páginas. */}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
      <div className="text-5xl">💬</div>
      <h3 className="text-lg font-medium">Selecciona una conversación</h3>
      <p className="max-w-md text-sm text-[var(--c-text-muted)]">
        Elige un canal, un grupo o un mensaje directo desde la barra lateral para empezar a chatear.
      </p>
    </div>
  );
}
