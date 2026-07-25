import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSession } from '../../app/providers/SessionProvider';
import { useMessages } from '../chat/hooks';
import { MessageList } from '../chat/components/MessageList';
import { MessageComposer } from '../chat/components/MessageComposer';
import { VozRoom } from '../voz/VozRoom';
import { getLiveKitToken } from '../voz/service';
import { Avatar } from '../../shared/components/Avatar';
import {
  HashIcon, SpeakerIcon, PlusIcon, PhoneIcon, XIcon, MicIcon, SettingsIcon, MenuIcon, UsersIcon,
} from '../../shared/components/Icon';
import {
  listCanalesEspacio, getOrCreateCanalConversacion, createCanal,
  getEspacio, listVozParticipantesEspacio, listEspacioMiembros,
  type Canal, type Espacio, type VozParticipante, type EspacioMiembro,
} from './service';
import { ServerSettingsModal } from './ServerSettingsModal';
import { ServerMembersPanel } from './ServerMembersPanel';
import type { ChatMessage, ReplyInfo } from '../chat/model';
import { supabase, realtimeChannel } from '../../shared/lib/supabase';

// ── Tipos internos ─────────────────────────────────────────────────────────────

interface VoiceRoom { token: string; url: string; canalId: string; }

// ══════════════════════════════════════════════════════════════════════════════
// Página principal
// ══════════════════════════════════════════════════════════════════════════════

export function ServidorPage() {
  const { espacioId, canalId: paramCanalId } = useParams<{ espacioId: string; canalId?: string }>();
  const { user } = useSession();
  const navigate = useNavigate();

  const [espacio,       setEspacio]       = useState<Espacio | null>(null);
  const [canales,       setCanales]       = useState<Canal[]>([]);
  const [selectedId,    setSelectedId]    = useState<string | null>(paramCanalId ?? null);
  const [convId,        setConvId]        = useState<string | null>(null);
  const [voiceRoom,     setVoiceRoom]     = useState<VoiceRoom | null>(null);
  const [connecting,    setConnecting]    = useState(false);
  const [connectErr,    setConnectErr]    = useState<string | null>(null);
  const [loadErr,       setLoadErr]       = useState<string | null>(null);
  const [convErr,       setConvErr]       = useState<string | null>(null);
  const [participants,  setParticipants]  = useState<VozParticipante[]>([]);
  const [createOpen,    setCreateOpen]    = useState(false);
  const [loadingConv,   setLoadingConv]   = useState(false);
  const [settingsOpen,  setSettingsOpen]  = useState(false);
  const [sidebarOpen,   setSidebarOpen]   = useState(false);
  const [members,       setMembers]       = useState<EspacioMiembro[]>([]);
  const [membersLoading, setMembersLoading] = useState(true);
  const [membersOpen,   setMembersOpen]   = useState(false);
  const participantsRef = useRef<VozParticipante[]>([]);

  // ── Carga inicial del espacio y sus canales ───────────────────────────────

  useEffect(() => {
    if (!espacioId) return;
    let alive = true;

    Promise.all([
      getEspacio(espacioId),
      listCanalesEspacio(espacioId),
      listEspacioMiembros(espacioId),
    ]).then(([e, list, serverMembers]) => {
      if (!alive) return;
      if (!e) {
        setLoadErr('No se pudo cargar este servidor o no tienes acceso.');
        setEspacio(null);
        setCanales([]);
        setMembersLoading(false);
        return;
      }
      setLoadErr(null);
      setEspacio(e);
      setCanales(list);
      setMembers(serverMembers);
      setMembersLoading(false);
      // Auto-seleccionar el primer canal de texto si no viene canalId en la URL
      if (!paramCanalId && list.length) {
        const first = list.find((c) => c.tipo === 'texto') ?? list[0];
        setSelectedId(first.id);
        navigate(`/app/servidor/${espacioId}/${first.id}`, { replace: true });
      }
    }).catch((e) => {
      if (!alive) return;
      setLoadErr(e instanceof Error ? e.message : 'No se pudo cargar el servidor');
      setEspacio(null);
      setCanales([]);
      setMembersLoading(false);
    });

    return () => { alive = false; };
  }, [espacioId, paramCanalId, navigate]);

  const refreshMembers = useCallback(() => {
    if (!espacioId) return;
    listEspacioMiembros(espacioId).then(setMembers).catch(() => undefined);
  }, [espacioId]);

  useEffect(() => {
    if (!espacioId) return;
    const channel = realtimeChannel(`members-espacio-${espacioId}`)
      .on('postgres_changes', {
        event: '*', schema: 'chat', table: 'espacio_miembro', filter: `espacio_id=eq.${espacioId}`,
      }, refreshMembers)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [espacioId, refreshMembers]);

  // ── Sincroniza selectedId cuando cambia el param de URL ──────────────────

  useEffect(() => {
    if (paramCanalId) setSelectedId(paramCanalId);
  }, [paramCanalId]);

  // ── Carga la conversación cuando se selecciona un canal de texto ──────────

  useEffect(() => {
    if (!selectedId) { setConvId(null); return; }
    const canal = canales.find((c) => c.id === selectedId);
    if (!canal || canal.tipo !== 'texto') { setConvId(null); return; }

    let alive = true;
    setLoadingConv(true);
    setConvErr(null);
    getOrCreateCanalConversacion(selectedId)
      .then((id) => { if (alive) setConvId(id); })
      .catch((e) => {
        if (!alive) return;
        setConvId(null);
        setConvErr(e instanceof Error ? e.message : 'No se pudo preparar el canal de texto');
      })
      .finally(() => { if (alive) setLoadingConv(false); });

    return () => { alive = false; };
  }, [selectedId, canales]);

  // ── Participantes de voz (poll cada 10s + Realtime) ───────────────────────

  const refreshParticipants = useCallback(() => {
    if (!espacioId) return;
    listVozParticipantesEspacio(espacioId).then((list) => {
      participantsRef.current = list;
      setParticipants(list);
    }).catch(() => {});
  }, [espacioId]);

  useEffect(() => {
    refreshParticipants();
    const t = setInterval(refreshParticipants, 10_000);

    // Realtime: escuchar cambios en sala_voz_participante
    const ch = realtimeChannel(`svp-espacio-${espacioId}`)
      .on('postgres_changes', {
        event: '*', schema: 'chat', table: 'sala_voz_participante',
      }, () => refreshParticipants())
      .subscribe();

    return () => {
      clearInterval(t);
      supabase.removeChannel(ch);
    };
  }, [espacioId, refreshParticipants]);

  // ── Conectar / desconectar voz ────────────────────────────────────────────

  const connectVoice = useCallback(async (canal: Canal) => {
    if (!user) return;
    setConnecting(true);
    setConnectErr(null);
    try {
      const nombre = (user.user_metadata?.nombre as string | undefined) ?? user.email ?? 'Usuario';
      const data = await getLiveKitToken(`unichat-canal-${canal.id}`, nombre, user.id);
      setVoiceRoom({ token: data.token, url: data.url, canalId: canal.id });
      setSelectedId(canal.id);
      navigate(`/app/servidor/${espacioId}/${canal.id}`, { replace: true });
      window.setTimeout(refreshParticipants, 600);
    } catch (e) {
      setConnectErr(e instanceof Error ? e.message : 'No se pudo conectar');
    } finally {
      setConnecting(false);
    }
  }, [user, espacioId, navigate, refreshParticipants]);

  const disconnectVoice = useCallback(() => {
    setVoiceRoom(null);
    window.setTimeout(refreshParticipants, 600);
  }, [refreshParticipants]);

  // ── Crear canal ───────────────────────────────────────────────────────────

  const handleCreateCanal = useCallback(async (nombre: string, tipo: 'texto' | 'voz', descripcion?: string) => {
    if (!espacioId) return;
    const id = await createCanal(espacioId, nombre, tipo, descripcion);
    const nuevo: Canal = { id, nombre, tipo, descripcion: descripcion ?? null, posicion: canales.length + 1 };
    setCanales((prev) => [...prev, nuevo]);
    setCreateOpen(false);
    if (tipo === 'texto') {
      setSelectedId(id);
      navigate(`/app/servidor/${espacioId}/${id}`, { replace: true });
    }
  }, [espacioId, canales.length, navigate]);

  // ── Seleccionar canal de texto ────────────────────────────────────────────

  const selectTextCanal = (canal: Canal) => {
    if (voiceRoom) disconnectVoice();
    setSelectedId(canal.id);
    setSidebarOpen(false);
    navigate(`/app/servidor/${espacioId}/${canal.id}`, { replace: true });
  };

  // ── Datos para renderizar ─────────────────────────────────────────────────

  const selectedCanal = canales.find((c) => c.id === selectedId) ?? null;
  const textCanales   = canales.filter((c) => c.tipo === 'texto');
  const voiceCanales  = canales.filter((c) => c.tipo === 'voz');
  const canManageServidor = !!user && !!espacio && (
    espacio.creadoPor === user.id || espacio.miRol === 'propietario' || espacio.miRol === 'admin'
  );

  // Participantes por canal de voz
  const partsByCanal = participants.reduce<Record<string, VozParticipante[]>>((acc, p) => {
    (acc[p.canalId] ??= []).push(p);
    return acc;
  }, {});

  // ─────────────────────────────────────────────────────────────────────────

  const sidebar = (
    <ChannelSidebar
      espacio={espacio}
      textCanales={textCanales}
      voiceCanales={voiceCanales}
      selectedId={selectedId}
      voiceRoomCanalId={voiceRoom?.canalId ?? null}
      partsByCanal={partsByCanal}
      connecting={connecting}
      myId={user?.id ?? null}
      onSelectText={selectTextCanal}
      onConnectVoice={connectVoice}
      onDisconnectVoice={disconnectVoice}
      onCreateOpen={() => setCreateOpen(true)}
      onOpenSettings={() => setSettingsOpen(true)}
    />
  );

  return (
    <div className="flex h-full bg-[var(--c-bg)]">
      {/* Sidebar de canales — drawer en mobile, fijo en desktop */}
      <aside className={[
        'fixed inset-y-0 left-0 z-40 w-56 overflow-y-auto border-r border-[var(--c-border)] bg-[var(--c-bg-soft)] transition-transform duration-300',
        'lg:relative lg:translate-x-0',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full',
      ].join(' ')}>
        {sidebar}
      </aside>

      {/* Overlay backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      )}

      {/* Contenido principal */}
      <main className="flex flex-1 flex-col overflow-hidden">
        {/* Botón hamburguesa */}
        <button
          onClick={() => setSidebarOpen((v) => !v)}
          aria-label={sidebarOpen ? 'Cerrar canales' : 'Abrir canales'}
          className="fixed top-3 left-3 z-50 flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--c-bg-raised)] border border-[var(--c-border)] text-[var(--c-text-muted)] lg:hidden transition-colors hover:text-[var(--c-text)]"
        >
          {sidebarOpen ? <XIcon size={18} /> : <MenuIcon size={18} />}
        </button>

        {connectErr && (
          <div className="mx-6 mt-3 rounded-lg border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-2 text-xs text-[var(--c-danger)]">
            {connectErr}
            <button onClick={() => setConnectErr(null)} className="ml-2 underline">Cerrar</button>
          </div>
        )}

        {loadErr && (
          <div className="mx-6 mt-3 rounded-lg border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-2 text-xs text-[var(--c-danger)]">
            {loadErr}
          </div>
        )}

        {loadErr ? null : !selectedCanal ? (
          <EmptyState onCreateOpen={() => setCreateOpen(true)} />
        ) : selectedCanal.tipo === 'texto' ? (
          <TextChannelView
            canal={selectedCanal}
            convId={convId}
            loading={loadingConv}
            prepareError={convErr}
            user={user}
          />
        ) : (
          <VoiceChannelView
            canal={selectedCanal}
            voiceRoom={voiceRoom}
            connecting={connecting}
            participants={partsByCanal[selectedCanal.id] ?? []}
            myId={user?.id ?? null}
            onConnect={() => connectVoice(selectedCanal)}
            onDisconnect={disconnectVoice}
            onParticipantsChanged={refreshParticipants}
          />
        )}
      </main>

      <button
        type="button"
        onClick={() => setMembersOpen(true)}
        aria-label="Ver integrantes del servidor"
        className="fixed bottom-4 right-4 z-30 flex h-11 items-center gap-2 rounded-full bg-[var(--c-primary)] px-4 text-xs font-semibold text-white shadow-xl lg:hidden"
      >
        <UsersIcon size={17} /> {members.length}
      </button>

      <ServerMembersPanel
        members={members}
        loading={membersLoading}
        mobileOpen={membersOpen}
        onClose={() => setMembersOpen(false)}
      />

      {createOpen && espacioId && (
        <CreateChannelModal
          onConfirm={handleCreateCanal}
          onClose={() => setCreateOpen(false)}
        />
      )}

      {settingsOpen && espacio && (
        <ServerSettingsModal
          espacio={espacio}
          canManage={canManageServidor}
          onUpdated={setEspacio}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Sidebar de canales estilo Discord
// ══════════════════════════════════════════════════════════════════════════════

function ChannelSidebar({
  espacio, textCanales, voiceCanales, selectedId, voiceRoomCanalId,
  partsByCanal, connecting, myId,
  onSelectText, onConnectVoice, onDisconnectVoice, onCreateOpen,
  onOpenSettings,
}: {
  espacio: Espacio | null;
  textCanales: Canal[];
  voiceCanales: Canal[];
  selectedId: string | null;
  voiceRoomCanalId: string | null;
  partsByCanal: Record<string, VozParticipante[]>;
  connecting: boolean;
  myId: string | null;
  onSelectText: (c: Canal) => void;
  onConnectVoice: (c: Canal) => void;
  onDisconnectVoice: () => void;
  onCreateOpen: () => void;
  onOpenSettings: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      {/* Cabecera del servidor */}
      <div className="border-b border-[var(--c-border)] px-4 py-3 shadow-sm">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-9 w-9 flex-none items-center justify-center rounded-xl text-sm font-bold text-white"
            style={{ background: `linear-gradient(135deg, ${espacio?.colorHex ?? '#6c8ef5'}, color-mix(in oklch, ${espacio?.colorHex ?? '#6c8ef5'} 60%, #000))` }}
          >
            {espacio?.iconoTexto ?? '…'}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold leading-tight">{espacio?.nombre ?? 'Servidor'}</p>
            {espacio?.cursoNombre && (
              <p className="truncate text-[10px] text-[var(--c-text-subtle)]">{espacio.cursoNombre}</p>
            )}
          </div>
          <button
            onClick={onOpenSettings}
            title="Ajustes del servidor"
            className="flex h-7 w-7 flex-none items-center justify-center rounded-md text-[var(--c-text-subtle)] transition-colors hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]"
          >
            <SettingsIcon size={14} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {/* ─── Canales de texto ──────────────────────────────── */}
        <SectionHeader label="Canales de texto" onAdd={onCreateOpen} />
        <div className="space-y-0.5">
          {textCanales.length === 0 ? (
            <p className="mx-3 text-[11px] text-[var(--c-text-subtle)] italic">Sin canales de texto</p>
          ) : textCanales.map((c) => (
            <ChannelRow
              key={c.id}
              label={c.nombre}
              icon={<HashIcon size={14} />}
              active={selectedId === c.id}
              onClick={() => onSelectText(c)}
            />
          ))}
        </div>

        {/* ─── Canales de voz ────────────────────────────────── */}
        <SectionHeader label="Canales de voz" onAdd={onCreateOpen} className="mt-4" />
        <div className="space-y-0.5">
          {voiceCanales.length === 0 ? (
            <p className="mx-3 text-[11px] text-[var(--c-text-subtle)] italic">Sin canales de voz</p>
          ) : voiceCanales.map((c) => {
            const parts = partsByCanal[c.id] ?? [];
            const inThis = voiceRoomCanalId === c.id;
            return (
              <div key={c.id}>
                <ChannelRow
                  label={c.nombre}
                  icon={<SpeakerIcon size={14} />}
                  active={selectedId === c.id}
                  badge={parts.length > 0 ? (
                    <span className="text-[10px] text-[var(--c-text-subtle)]">{parts.length}</span>
                  ) : undefined}
                  rightAction={inThis ? (
                    <button
                      onClick={(e) => { e.stopPropagation(); onDisconnectVoice(); }}
                      title="Salir del canal de voz"
                      className="flex h-5 w-5 items-center justify-center rounded text-[var(--c-danger)] hover:bg-[var(--c-danger-soft)] opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <PhoneIcon size={11} className="rotate-[135deg]" />
                    </button>
                  ) : (
                    <button
                      onClick={(e) => { e.stopPropagation(); onConnectVoice(c); }}
                      disabled={connecting}
                      title="Unirse al canal de voz"
                      className="flex h-5 w-5 items-center justify-center rounded text-[var(--c-text-subtle)] hover:text-[var(--c-primary)] hover:bg-[var(--c-primary-soft)] opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-30"
                    >
                      <PhoneIcon size={11} />
                    </button>
                  )}
                  indicator={inThis ? <span className="h-2 w-2 rounded-full bg-[var(--c-success)]" /> : undefined}
                  onClick={() => {
                    if (inThis) onDisconnectVoice();
                    else onConnectVoice(c);
                  }}
                />

                {/* Participantes conectados al canal de voz */}
                {parts.length > 0 && (
                  <div className="ml-6 mt-0.5 space-y-0.5 pb-1">
                    {parts.map((p) => (
                      <div key={p.usuarioId} className="flex items-center gap-1.5 rounded px-2 py-0.5">
                        <div className="relative">
                          <Avatar name={p.nombre} url={p.avatarUrl} size={18} />
                          {p.muted && (
                            <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center rounded-full bg-[var(--c-danger)] ring-1 ring-[var(--c-bg-soft)]">
                              <MicIcon size={7} />
                            </span>
                          )}
                        </div>
                        <span className={[
                          'truncate text-[11px]',
                          p.usuarioId === myId
                            ? 'font-medium text-[var(--c-text)]'
                            : 'text-[var(--c-text-muted)]',
                        ].join(' ')}>
                          {p.nombre}{p.usuarioId === myId ? ' (tú)' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── Helpers del sidebar ───────────────────────────────────────────────────────

function SectionHeader({ label, onAdd, className = '' }: { label: string; onAdd: () => void; className?: string }) {
  return (
    <div className={`group flex items-center justify-between px-3 py-1.5 ${className}`}>
      <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
        {label}
      </span>
      <button
        onClick={onAdd}
        title={`Crear canal`}
        className="flex h-4 w-4 items-center justify-center rounded text-[var(--c-text-subtle)] opacity-0 transition-opacity hover:text-[var(--c-text)] group-hover:opacity-100"
      >
        <PlusIcon size={12} />
      </button>
    </div>
  );
}

function ChannelRow({
  label, icon, active, badge, rightAction, indicator, onClick,
}: {
  label: string;
  icon: React.ReactNode;
  active: boolean;
  badge?: React.ReactNode;
  rightAction?: React.ReactNode;
  indicator?: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={[
        'group mx-2 flex w-[calc(100%-1rem)] items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
        active
          ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
          : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
      ].join(' ')}
    >
      <span className="flex-none text-[var(--c-text-subtle)]">{icon}</span>
      <span className="min-w-0 flex-1 truncate text-xs font-medium">{label}</span>
      {badge}
      {rightAction}
      {indicator}
    </button>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Vista de canal de texto
// ══════════════════════════════════════════════════════════════════════════════

function TextChannelView({
  canal, convId, loading, prepareError, user,
}: {
  canal: Canal;
  convId: string | null;
  loading: boolean;
  prepareError: string | null;
  user: any;
}) {
  const {
    messages, users, mentionUsers, loading: msgsLoading, sending, scanning, error,
    send, sendMedia, sendPoll, sendSticker,
    editMessage, deleteMessage,
    reactions, readBy, toggleReaction, votes, voteOnPoll,
  } = useMessages(convId);

  const [replyTo, setReplyTo] = useState<(ReplyInfo & { senderName?: string }) | null>(null);

  return (
    <>
      {/* Header */}
      <header className="flex items-center gap-2 border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-5 py-3">
        <HashIcon size={16} className="flex-none text-[var(--c-text-subtle)]" />
        <div>
          <h2 className="text-sm font-semibold">{canal.nombre}</h2>
          {canal.descripcion && (
            <p className="text-xs text-[var(--c-text-subtle)]">{canal.descripcion}</p>
          )}
        </div>
      </header>

      {(prepareError || error) && (
        <div className="mx-6 mt-3 rounded-lg border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-2 text-xs text-[var(--c-danger)]">
          {prepareError || error}
        </div>
      )}

      {prepareError ? (
        <div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-[var(--c-text-muted)]">
          No se pudo abrir este canal. Intenta recargar o revisa tus permisos.
        </div>
      ) : loading || !convId ? (
        <div className="flex flex-1 items-center justify-center gap-2 text-sm text-[var(--c-text-muted)]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
          Preparando canal…
        </div>
      ) : (
        <>
          <MessageList
            messages={messages}
            users={users}
            myId={user?.id ?? null}
            loading={msgsLoading}
            reactions={reactions}
            readBy={readBy}
            onReact={toggleReaction}
            onReply={(msg: ChatMessage) => {
              const sender = msg.remitenteId ? users[msg.remitenteId] : undefined;
              setReplyTo({ id: msg.id, text: msg.text, remitenteId: msg.remitenteId, senderName: sender?.nombre });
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
            disabled={!convId}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
          />
        </>
      )}
    </>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Vista de canal de voz
// ══════════════════════════════════════════════════════════════════════════════

function VoiceChannelView({
  canal, voiceRoom, connecting, participants, myId, onConnect, onDisconnect, onParticipantsChanged,
}: {
  canal: Canal;
  voiceRoom: VoiceRoom | null;
  connecting: boolean;
  participants: VozParticipante[];
  myId: string | null;
  onConnect: () => void;
  onDisconnect: () => void;
  onParticipantsChanged: () => void;
}) {
  const inThisChannel = voiceRoom?.canalId === canal.id;

  return (
    <>
      {/* Header */}
      <header className="flex items-center justify-between border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-5 py-3">
        <div className="flex items-center gap-2">
          <SpeakerIcon size={16} className="flex-none text-[var(--c-text-subtle)]" />
          <div>
            <h2 className="text-sm font-semibold">{canal.nombre}</h2>
            {canal.descripcion && (
              <p className="text-xs text-[var(--c-text-subtle)]">{canal.descripcion}</p>
            )}
          </div>
        </div>
        {inThisChannel ? (
          <button
            onClick={onDisconnect}
            className="flex h-8 items-center gap-1.5 rounded-md bg-[var(--c-danger)] px-3 text-xs font-semibold text-white hover:opacity-90"
          >
            <PhoneIcon size={13} className="rotate-[135deg]" /> Salir
          </button>
        ) : (
          <button
            onClick={onConnect}
            disabled={connecting}
            className="flex h-8 items-center gap-1.5 rounded-md bg-[var(--c-success,#22c55e)] px-3 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            <PhoneIcon size={13} /> {connecting ? 'Conectando…' : 'Unirse'}
          </button>
        )}
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Área principal: VozRoom o placeholder */}
        <div className="flex-1 overflow-hidden">
          {inThisChannel && voiceRoom ? (
            <VozRoom
              token={voiceRoom.token}
              serverUrl={voiceRoom.url}
              channelName={canal.nombre}
              canalId={canal.id}
              userId={myId ?? undefined}
              onLeave={onDisconnect}
              onParticipantsChanged={onParticipantsChanged}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center px-8">
              <div className="mb-4 text-6xl">🔊</div>
              <h3 className="text-lg font-semibold">{canal.nombre}</h3>
              <p className="mt-2 max-w-sm text-sm text-[var(--c-text-muted)]">
                {participants.length > 0
                  ? `${participants.length} persona${participants.length !== 1 ? 's' : ''} conectada${participants.length !== 1 ? 's' : ''}. Únete para hablar con ellas.`
                  : 'Nadie está conectado todavía. Sé el primero en entrar.'}
              </p>
              <button
                onClick={onConnect}
                disabled={connecting}
                className="mt-5 flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--c-success,#22c55e)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                <PhoneIcon size={15} /> {connecting ? 'Conectando…' : 'Unirse al canal'}
              </button>
            </div>
          )}
        </div>

        {/* Panel derecho: lista de participantes — oculto en mobile */}
        {participants.length > 0 && (
          <aside className="w-52 flex-none border-l border-[var(--c-border)] bg-[var(--c-bg-soft)] p-3 hidden md:block">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Conectados · {participants.length}
            </p>
            <div className="space-y-2">
              {participants.map((p) => (
                <div key={p.usuarioId} className="flex items-center gap-2">
                  <div className="relative">
                    <Avatar name={p.nombre} url={p.avatarUrl} size={32} />
                    {p.muted && (
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--c-danger)] ring-2 ring-[var(--c-bg-soft)]">
                        <MicIcon size={9} />
                      </span>
                    )}
                    {!p.muted && (
                      <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-[var(--c-success)] ring-2 ring-[var(--c-bg-soft)]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">
                      {p.nombre}{p.usuarioId === myId ? ' (tú)' : ''}
                    </p>
                    <p className="text-[10px] text-[var(--c-text-subtle)]">
                      {p.muted ? 'Silenciado' : 'Hablando'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>
    </>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// Modal para crear canal
// ══════════════════════════════════════════════════════════════════════════════

function CreateChannelModal({
  onConfirm, onClose,
}: {
  onConfirm: (nombre: string, tipo: 'texto' | 'voz', descripcion?: string) => Promise<void>;
  onClose: () => void;
}) {
  const [nombre,      setNombre]      = useState('');
  const [tipo,        setTipo]        = useState<'texto' | 'voz'>('texto');
  const [descripcion, setDescripcion] = useState('');
  const [saving,      setSaving]      = useState(false);
  const [err,         setErr]         = useState<string | null>(null);

  const handleSubmit = async () => {
    const safeName = nombre.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!safeName) {
      setErr('El nombre debe tener letras, números o guiones.');
      return;
    }
    setSaving(true);
    setErr(null);
    try {
      await onConfirm(safeName, tipo, descripcion.trim() || undefined);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al crear canal');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="uc-modal-backdrop" onClick={onClose}>
      <div className="uc-modal-panel w-full max-w-md" onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
          <div>
            <h3 className="text-base font-semibold">Crear canal</h3>
            <p className="text-xs text-[var(--c-text-subtle)]">Los canales son donde el equipo se comunica.</p>
          </div>
          <button onClick={onClose} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]">
            <XIcon size={16} />
          </button>
        </div>

        <div className="space-y-5 p-5">

          {/* Tipo de canal */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Tipo de canal
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(['texto', 'voz'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTipo(t)}
                  className={[
                    'flex items-center gap-3 rounded-[var(--radius-md)] border p-3 text-left transition-colors',
                    tipo === t
                      ? 'border-[var(--c-primary)] bg-[var(--c-primary-soft)]'
                      : 'border-[var(--c-border)] hover:bg-[var(--c-bg-raised)]',
                  ].join(' ')}
                >
                  <span className="flex-none text-[var(--c-text-subtle)]">
                    {t === 'texto' ? <HashIcon size={20} /> : <SpeakerIcon size={20} />}
                  </span>
                  <div>
                    <p className="text-sm font-medium capitalize">{t === 'texto' ? 'Texto' : 'Voz'}</p>
                    <p className="text-[10px] text-[var(--c-text-subtle)]">
                      {t === 'texto' ? 'Mensajes, archivos y más' : 'Audio y video en tiempo real'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Nombre */}
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Nombre del canal
            </span>
            <div className="flex items-center overflow-hidden rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] focus-within:border-[var(--c-primary)]">
              <span className="pl-3 text-[var(--c-text-subtle)]">
                {tipo === 'texto' ? <HashIcon size={14} /> : <SpeakerIcon size={14} />}
              </span>
              <input
                autoFocus
                value={nombre}
                onChange={(e) => setNombre(e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''))}
                onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                placeholder={tipo === 'texto' ? 'general' : 'sala-de-voz'}
                className="h-9 flex-1 bg-transparent px-2 text-sm focus:outline-none"
              />
            </div>
            <p className="mt-1 text-[10px] text-[var(--c-text-subtle)]">
              Solo minúsculas, números y guiones.
            </p>
          </label>

          {/* Descripción (opcional) */}
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Descripción <span className="normal-case font-normal">(opcional)</span>
            </span>
            <input
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="¿Para qué es este canal?"
              className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
            />
          </label>

          {err && (
            <p className="text-xs text-[var(--c-danger)]">{err}</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-[var(--c-border)] px-5 py-4">
          <button onClick={onClose} className="rounded-[var(--radius-sm)] px-4 py-2 text-sm text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]">
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={!nombre.trim() || saving}
            className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {saving && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
            {saving ? 'Creando…' : 'Crear canal'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Empty state ───────────────────────────────────────────────────────────────

function EmptyState({ onCreateOpen }: { onCreateOpen: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      <div className="mb-4 text-5xl">💬</div>
      <h3 className="text-lg font-semibold">Este servidor no tiene canales todavía</h3>
      <p className="mt-2 max-w-sm text-sm text-[var(--c-text-muted)]">
        Crea tu primer canal de texto o de voz para empezar.
      </p>
      <button
        onClick={onCreateOpen}
        className="mt-5 flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--c-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
      >
        <PlusIcon size={15} /> Crear canal
      </button>
    </div>
  );
}
