import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ContextSwitch } from './ContextSwitch';
import { UserPill } from './UserPill';
import { useMembers } from '../../../app/providers/MembersPanelProvider';
import { ConversationList } from '../../chat/components/ConversationList';
import { useConversations } from '../../chat/hooks';
import { NotificationBell } from '../../notifications/components/NotificationBell';
import { SettingsModal } from '../../settings/SettingsModal';
import { CreateChannelModal } from '../../personal/components/CreateChannelModal';
import { StoryRing } from '../../personal/components/StoryRing';
import { StoryViewer } from '../../personal/components/StoryViewer';
import { CreateStoryModal } from '../../personal/components/CreateStoryModal';
import { useSession } from '../../../app/providers/SessionProvider';
import { findOrCreateSavedMessages, listActiveHistorias, type StoryGroup } from '../../personal/service';
import { fetchContacts } from '../../contacts/service';
import {
  ChatIcon, UsersIcon, GlobeIcon, HashIcon, PlusIcon, BookmarkIcon, SearchIcon, LinkIcon, ServerIcon,
} from '../../../shared/components/Icon';import type { ConversationListItem } from '../../chat/model';
import { NavLink as RouterNavLink } from 'react-router-dom';

const PERSONAL_NAV = [
  { to: '/app/chats',      label: 'Mensajes directos', icon: ChatIcon   },
  { to: '/app/contactos',  label: 'Contactos',         icon: UsersIcon  },
  { to: '/app/servidores', label: 'Servidores',        icon: ServerIcon },
  { to: '/app/explorar',   label: 'Explorar',          icon: GlobeIcon  },
];

/**
 * Panel lateral del modo Personal — simétrico al SidePanel académico.
 * Estructura:
 *   [Header — brand + ContextSwitch]
 *   [Nav    — Mensajes / Contactos / Explorar]
 *   [Canales personales + botón crear]
 *   [DMs recientes]
 *   [UserPill]
 */
export function Sidebar() {
  const { user }                       = useSession();
  const { showMembers, toggleMembers } = useMembers();
  const { data: dms, all, loading }    = useConversations();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [createOpen,   setCreateOpen]   = useState(false);
  const [joinOpen,     setJoinOpen]     = useState(false);
  const [joinValue,    setJoinValue]    = useState('');
  const [loadingSaved, setLoadingSaved] = useState(false);
  const navigate = useNavigate();

  const handleJoinSubmit = () => {
    const raw = joinValue.trim();
    if (!raw) return;
    // Detectar si es link de servidor o de canal
    const serverMatch = raw.match(/\/join-server\/([A-Za-z0-9]+)/);
    const channelMatch = raw.match(/\/join\/([A-Za-z0-9]+)/);
    setJoinOpen(false);
    setJoinValue('');
    if (serverMatch) {
      navigate(`/app/join-server/${serverMatch[1]}`);
    } else if (channelMatch) {
      navigate(`/app/join/${channelMatch[1]}`);
    } else {
      // Por defecto intentar como servidor primero
      navigate(`/app/join-server/${raw}`);
    }
  };

  // ── Historias ─────────────────────────────────────────────────────────────
  const [storyGroups,    setStoryGroups]    = useState<StoryGroup[]>([]);
  const [viewerOpen,     setViewerOpen]     = useState(false);
  const [viewerGroupIdx, setViewerGroupIdx] = useState(0);
  const [createStoryOpen, setCreateStoryOpen] = useState(false);

  const loadStories = () => {
    if (!user) return;
    fetchContacts(user.id)
      .then((contacts) => {
        const accepted = contacts.filter((c) => c.relacion === 'aceptado').map((c) => c.id);
        return listActiveHistorias(user.id, accepted);
      })
      .then(setStoryGroups)
      .catch(() => {});
  };

  useEffect(() => {
    loadStories();
    const interval = setInterval(loadStories, 60_000); // refrescar cada minuto
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Canales personales — extraídos del listado completo (all) sin filtrar por belongsTo
  const channels = all.filter((c) => c.tipo === 'canal_personal');

  const openSavedMessages = async () => {
    if (!user || loadingSaved) return;
    setLoadingSaved(true);
    try {
      const id = await findOrCreateSavedMessages(user.id);
      navigate(`/app/chats/${id}`);
    } catch { /* silencioso */ } finally {
      setLoadingSaved(false);
    }
  };

  return (
    <aside className="flex h-full w-64 flex-none flex-col border-r border-[var(--c-border)] bg-[var(--c-bg-soft)]">

      {/* ── Header ──────────────────────────────────────────────── */}
      <header className="flex flex-col gap-3 border-b border-[var(--c-border)] px-3 py-3">
        <div className="flex items-start justify-between px-1">
          <div className="leading-tight">
            <div className="text-base font-bold">UniChat</div>
            <div className="truncate text-[10px] text-[var(--c-text-subtle)]">
              Espacio Personal
            </div>
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <button
              onClick={toggleMembers}
              aria-label={showMembers ? 'Ocultar miembros' : 'Mostrar miembros'}
              title={showMembers ? 'Ocultar miembros' : 'Mostrar miembros'}
              className={[
                'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
                showMembers
                  ? 'bg-[var(--c-primary-soft)] text-[var(--c-primary)]'
                  : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
              ].join(' ')}
            >
              <UsersIcon size={14} />
            </button>
          </div>
        </div>
        <ContextSwitch />
      </header>

      {/* ── Navigation ──────────────────────────────────────────── */}
      <nav className="flex flex-col gap-0.5 border-b border-[var(--c-border)] px-2 py-2">
        {/* Búsqueda global */}
        <NavLink
          to="/app/buscar"
          className={({ isActive }) => [
            'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors',
            isActive
              ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
              : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
          ].join(' ')}
        >
          <SearchIcon size={16} />
          <span>Buscar</span>
        </NavLink>

        {/* Mensajes guardados */}
        <button
          onClick={() => void openSavedMessages()}
          disabled={loadingSaved}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-[var(--c-text-muted)] transition-colors hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)] disabled:opacity-50"
        >
          {loadingSaved
            ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
            : <BookmarkIcon size={16} />}
          <span>Mensajes guardados</span>
        </button>

        {PERSONAL_NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end
            className={({ isActive }) => [
              'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors',
              isActive
                ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
                : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
            ].join(' ')}
          >
            <Icon size={16} />
            <span>{label}</span>
          </NavLink>
        ))}

      </nav>

      {/* ── Canales personales ──────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto">

        {/* Sección: Mis canales */}
        <div className="px-3 pb-0.5 pt-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Mis canales
            </p>
            <div className="flex items-center gap-0.5">
              <button
                onClick={() => { setJoinOpen((v) => !v); setJoinValue(''); }}
                title="Unirse con link de invitación"
                className="flex h-5 w-5 items-center justify-center rounded text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)] transition-colors"
              >
                <LinkIcon size={12} />
              </button>
              <button
                onClick={() => setCreateOpen(true)}
                title="Crear canal personal"
                className="flex h-5 w-5 items-center justify-center rounded text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)] transition-colors"
              >
                <PlusIcon size={13} />
              </button>
            </div>
          </div>

          {/* Input inline de unirse con link */}
          {joinOpen && (
            <div className="mt-2 flex items-center gap-1.5">
              <input
                autoFocus
                value={joinValue}
                onChange={(e) => setJoinValue(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleJoinSubmit(); if (e.key === 'Escape') setJoinOpen(false); }}
                placeholder="Pega el link o código"
                className="h-7 flex-1 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg)] px-2 text-xs focus:border-[var(--c-primary)] focus:outline-none"
              />
              <button
                onClick={handleJoinSubmit}
                disabled={!joinValue.trim()}
                className="h-7 rounded-[var(--radius-md)] bg-[var(--c-primary)] px-2 text-xs font-medium text-white transition-opacity disabled:opacity-40 hover:opacity-90"
              >
                Ir
              </button>
            </div>
          )}
        </div>

        {channels.length === 0 ? (
          <button
            onClick={() => setCreateOpen(true)}
            className="mx-3 mt-1 flex w-[calc(100%-1.5rem)] items-center gap-2 rounded-md border border-dashed border-[var(--c-border)] px-2 py-2 text-xs text-[var(--c-text-subtle)] hover:border-[var(--c-primary)]/40 hover:text-[var(--c-text)] transition-colors"
          >
            <PlusIcon size={12} />
            Crear tu primer canal
          </button>
        ) : (
          <ul className="mt-1">
            {channels.map((ch) => <ChannelRow key={ch.id} channel={ch} />)}
          </ul>
        )}

        {/* Sección: Historias */}
        {(storyGroups.length > 0 || user) && (
          <div className="pt-4">
            <div className="px-3 pb-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                Historias
              </p>
            </div>
            <div className="flex gap-3 overflow-x-auto px-3 pb-2 scrollbar-none">
              {/* Propio usuario siempre primero */}
              {user && (
                <StoryRing
                  name={user.user_metadata?.nombre ?? user.email ?? 'Yo'}
                  avatarUrl={null}
                  isOwn
                  hasStories={storyGroups.some((g) => g.usuarioId === user.id)}
                  onAdd={() => setCreateStoryOpen(true)}
                  onClick={() => {
                    const myIdx = storyGroups.findIndex((g) => g.usuarioId === user.id);
                    if (myIdx >= 0) {
                      setViewerGroupIdx(myIdx);
                      setViewerOpen(true);
                    } else {
                      setCreateStoryOpen(true);
                    }
                  }}
                />
              )}
              {/* Historias de contactos */}
              {storyGroups
                .filter((g) => g.usuarioId !== user?.id)
                .map((g, i) => (
                  <StoryRing
                    key={g.usuarioId}
                    name={g.nombre}
                    avatarUrl={g.avatarUrl}
                    hasUnviewed={!g.allViewed}
                    onClick={() => {
                      const realIdx = storyGroups.findIndex((sg) => sg.usuarioId === g.usuarioId);
                      setViewerGroupIdx(realIdx >= 0 ? realIdx : i);
                      setViewerOpen(true);
                    }}
                  />
                ))}
            </div>
          </div>
        )}

        {/* Sección: DMs recientes */}
        {dms.length > 0 && (
          <div className="px-3 pb-0.5 pt-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Mensajes directos
            </p>
          </div>
        )}
        <div className="py-1">
          <ConversationList
            items={dms}
            loading={loading}
            emptyHint=""
          />
        </div>

      </div>

      {/* ── User pill ───────────────────────────────────────────── */}
      <UserPill onOpenSettings={() => setSettingsOpen(true)} />

      {/* ── Modales ─────────────────────────────────────────────── */}
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      {createOpen && user && (
        <CreateChannelModal
          userId={user.id}
          onCreated={() => { /* la lista se actualiza via useConversations reload */ }}
          onClose={() => setCreateOpen(false)}
        />
      )}

      {/* Historia: crear */}
      {createStoryOpen && user && (
        <CreateStoryModal
          userId={user.id}
          onCreated={loadStories}
          onClose={() => setCreateStoryOpen(false)}
        />
      )}

      {/* Historia: ver */}
      {viewerOpen && storyGroups.length > 0 && user && (
        <StoryViewer
          groups={storyGroups}
          initialGroupIdx={viewerGroupIdx}
          myId={user.id}
          onDeleted={loadStories}
          onClose={() => { setViewerOpen(false); loadStories(); }}
        />
      )}
    </aside>
  );
}

/** Fila de un canal personal en el sidebar. */
function ChannelRow({ channel }: { channel: ConversationListItem }) {
  return (
    <li>
      <RouterNavLink
        to={`/app/chats/${channel.id}`}
        className={({ isActive }) => [
          'flex items-center gap-2 mx-2 rounded-md px-2 py-1.5 text-sm transition-colors',
          isActive
            ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
            : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
        ].join(' ')}
      >
        <HashIcon size={15} className="flex-none" />
        <span className="truncate">{channel.titulo}</span>
      </RouterNavLink>
    </li>
  );
}
