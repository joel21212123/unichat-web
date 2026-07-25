import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAppContext } from '../../../app/providers/ContextProvider';
import { useCall } from '../../../app/providers/CallProvider';
import { AcademicLayout } from '../components/AcademicLayout';
import { SidePanelSearch, SectionHeading } from '../components/sidepanels/SidePanelSearch';
import { Avatar } from '../../../shared/components/Avatar';
import { Button } from '../../../shared/components/Button';
import {
  ChatIcon, PhoneIcon, UsersIcon, VideoIcon,
  XIcon, CheckIcon, BellIcon, UserPlusIcon,
} from '../../../shared/components/Icon';
import { relativeTime } from '../../../shared/utils/time';
import { useContacts } from '../../contacts/hooks';
import type { ContactUser, EstadoPresencia } from '../../contacts/service';

// ─── Helpers de presencia ──────────────────────────────────────────────────

const PRESENCE_COLOR: Record<EstadoPresencia, string> = {
  online:  '#34d399',
  away:    '#fbbf24',
  busy:    '#ef4444',
  offline: '#6e6886',
};
const PRESENCE_LABEL: Record<EstadoPresencia, string> = {
  online:  'En línea',
  away:    'Ausente',
  busy:    'Ocupado',
  offline: 'Desconectado',
};

type Tab = 'todos' | 'online' | 'docentes' | 'pendientes';

// ─── Página principal ──────────────────────────────────────────────────────

export function ContactosPage() {
  const { context } = useAppContext();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    contacts, loading,
    searchQ, setSearchQ,
    searchResults, searching,
    busy,
    doSendRequest, doAccept, doReject, doRemove, doSilence, doOpenDm,
  } = useContacts();

  // ── Sistema de llamadas global ────────────────────────────────────────────
  const { phase: callPhase, startCall } = useCall();

  const [tab, setTab]       = useState<Tab>('todos');
  const [active, setActive] = useState<ContactUser | null>(null);

  // Auto-selección cuando se llega desde GlobalSearch con ?user=ID&q=nombre
  const targetUserId   = searchParams.get('user');
  const targetUserName = searchParams.get('q');
  const didAutoSelect  = useRef(false);

  useEffect(() => {
    if (!targetUserId || didAutoSelect.current) return;
    // 1. Buscar en contactos ya cargados
    const fromContacts = contacts.find((c) => c.id === targetUserId);
    if (fromContacts) { setActive(fromContacts); didAutoSelect.current = true; return; }
    // 2. No está en contactos → disparar búsqueda por nombre
    if (targetUserName && !searchQ) setSearchQ(targetUserName);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contacts, targetUserId]);

  useEffect(() => {
    if (!targetUserId || didAutoSelect.current || !searchResults.length) return;
    const found = searchResults.find((c) => c.id === targetUserId);
    if (found) { setActive(found); didAutoSelect.current = true; }
  }, [searchResults, targetUserId]);

  const isSearching = searchQ.trim().length > 0;

  // Contactos aceptados para las tabs
  const accepted = useMemo(() => contacts.filter((c) => c.relacion === 'aceptado'), [contacts]);
  const pending  = useMemo(() => contacts.filter((c) => c.relacion === 'pendiente_recibida'), [contacts]);

  const filtered = useMemo(() => {
    if (tab === 'online')    return accepted.filter((c) => c.presencia === 'online');
    if (tab === 'docentes')  return accepted.filter((c) => c.rol === 'Docente');
    if (tab === 'pendientes') return pending;
    return accepted;
  }, [tab, accepted, pending]);

  const handleOpenDm = async (contact: ContactUser) => {
    const convId = await doOpenDm(contact.id);
    if (convId) navigate(`/app/chats/${convId}`);
  };

  // Inicia una llamada 1:1 delegando al CallProvider global (señalización incluida)
  const handleCall = async (contact: ContactUser, mode: 'audio' | 'video') => {
    if (callPhase !== 'idle') return;
    const convId = await doOpenDm(contact.id).catch(() => null);
    if (!convId) return;
    startCall({
      otherId:        contact.id,
      otherName:      contact.nombre,
      otherAvatarUrl: contact.avatarUrl ?? null,
      hasVideo:       mode === 'video',
      convId,
    }).catch(() => { /* CallProvider handles errors internally */ });
  };

  // Lista lateral: búsqueda activa → resultados; sino → contactos aceptados
  const sideList = isSearching ? searchResults : accepted;

  const sidePanelContent = (
    <div className="flex flex-col">
      <SidePanelSearch
        value={searchQ}
        onChange={setSearchQ}
        placeholder={isSearching ? 'Buscar usuarios…' : 'Buscar contacto…'}
      />
      <SectionHeading>
        {isSearching
          ? `Resultados · ${searching ? '…' : searchResults.length}`
          : `Contactos · ${accepted.length}`}
      </SectionHeading>

      {loading && !isSearching && (
        <div className="space-y-1 px-2 py-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-md bg-[var(--c-bg-raised)]/60" />
          ))}
        </div>
      )}

      <div className="space-y-0.5">
        {sideList.map((c) => (
          <SideContactRow
            key={c.id}
            contact={c}
            isActive={active?.id === c.id}
            busy={busy === c.id}
            onSelect={() => setActive(c)}
            onSend={() => doSendRequest(c.id)}
            onAccept={() => doAccept(c.solicitanteId!)}
            onReject={() => doReject(c.solicitanteId!)}
          />
        ))}

        {!loading && sideList.length === 0 && (
          <p className="mx-3 mt-4 text-center text-[11px] text-[var(--c-text-subtle)]">
            {isSearching ? 'Sin resultados' : 'Aún no tienes contactos.'}
          </p>
        )}
      </div>
    </div>
  );

  const mainContent = (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-3">
        <div className="flex items-center gap-2">
          <UsersIcon size={18} />
          <h1 className="text-lg font-semibold tracking-tight">Contactos</h1>
          {!isSearching && (
            <span className="ml-1 inline-flex items-center rounded-full bg-[var(--c-bg-raised)] px-2 py-0.5 text-[10px] text-[var(--c-text-muted)]">
              {filtered.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {searchQ && (
            <button
              onClick={() => setSearchQ('')}
              className="flex items-center gap-1 text-xs text-[var(--c-text-muted)] hover:text-[var(--c-text)]"
            >
              <XIcon size={12} /> Limpiar búsqueda
            </button>
          )}
        </div>
      </header>

      {/* Tabs */}
      <nav className="flex border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6">
        {(['todos', 'online', 'docentes', 'pendientes'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={[
              'relative px-4 py-2.5 text-xs font-medium transition-colors',
              tab === t ? 'text-[var(--c-text)]' : 'text-[var(--c-text-muted)] hover:text-[var(--c-text)]',
            ].join(' ')}
          >
            {t === 'todos' ? 'Todos' : t === 'online' ? 'En línea' : t === 'docentes' ? 'Docentes' : 'Pendientes'}
            {t === 'pendientes' && pending.length > 0 && (
              <span className="ml-1.5 inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[var(--c-danger)] px-1 text-[8px] font-bold text-white">
                {pending.length}
              </span>
            )}
            {tab === t && (
              <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-[var(--c-primary)]" />
            )}
          </button>
        ))}
      </nav>

      <div className="flex-1 overflow-y-auto px-8 py-6">
        {tab === 'pendientes' ? (
          <PendingList
            items={pending}
            busy={busy}
            onAccept={(c) => doAccept(c.solicitanteId!)}
            onReject={(c) => doReject(c.solicitanteId!)}
          />
        ) : active ? (
          <ContactDetail
            contact={active}
            busy={busy === active.id}
            callDisabled={callPhase !== 'idle'}
            onMessage={() => handleOpenDm(active)}
            onCall={(mode) => void handleCall(active, mode)}
            onSilence={(sil) => doSilence(active.id, sil)}
            onRemove={async () => { await doRemove(active.id); setActive(null); }}
          />
        ) : (
          <EmptyDetail />
        )}
      </div>
    </div>
  );

  // En modo personal AppShell ya provee el Sidebar — no anidamos AcademicLayout
  // (que añadiría un segundo SidePanel). Usamos un layout de dos columnas simple.
  const wrappedContent = context === 'personal' ? (
    <PersonalContactsLayout side={sidePanelContent}>
      {mainContent}
    </PersonalContactsLayout>
  ) : (
    <AcademicLayout side={sidePanelContent}>
      {mainContent}
    </AcademicLayout>
  );

  // Los overlays de llamada se gestionan globalmente en AppShell — no se montan aquí.
  return wrappedContent;
}

// ─── Layout para modo personal ─────────────────────────────────────────────

function PersonalContactsLayout({ side, children }: { side: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-full bg-[var(--c-bg)]">
      <aside className="w-64 flex-none overflow-y-auto border-r border-[var(--c-border)] bg-[var(--c-bg-soft)] py-2">
        {side}
      </aside>
      <main className="flex-1 overflow-hidden">{children}</main>
    </div>
  );
}

// ─── Fila lateral ──────────────────────────────────────────────────────────

function SideContactRow({
  contact, isActive, busy,
  onSelect, onSend, onAccept, onReject,
}: {
  contact: ContactUser;
  isActive: boolean;
  busy: boolean;
  onSelect: () => void;
  onSend: () => void;
  onAccept: () => void;
  onReject: () => void;
}) {
  return (
    <div
      className={[
        'mx-2 flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors',
        isActive
          ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
          : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
      ].join(' ')}
    >
      <button className="flex min-w-0 flex-1 items-center gap-2" onClick={onSelect}>
        <div className="relative flex-none">
          <Avatar name={contact.nombre} url={contact.avatarUrl} size={28} />
          <span
            className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--c-bg-soft)]"
            style={{ background: PRESENCE_COLOR[contact.presencia] }}
          />
        </div>
        <div className="min-w-0 flex-1 text-left">
          <div className="truncate text-xs font-medium">{contact.nombre}</div>
          <div className="truncate text-[10px] text-[var(--c-text-subtle)]">
            {contact.handle ? `@${contact.handle}` : contact.rol}
          </div>
        </div>
      </button>

      {/* Acción rápida según relación */}
      {busy ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border border-[var(--c-primary)] border-t-transparent" />
      ) : contact.relacion === null ? (
        <button
          onClick={onSend}
          title="Enviar solicitud de contacto"
          className="text-[var(--c-text-muted)] hover:text-[var(--c-primary)] transition-colors"
        >
          <UserPlusIcon size={14} />
        </button>
      ) : contact.relacion === 'pendiente_recibida' ? (
        <div className="flex gap-1">
          <button onClick={onAccept} title="Aceptar" className="text-[var(--c-success,#34d399)] hover:opacity-80"><CheckIcon size={13} /></button>
          <button onClick={onReject} title="Rechazar" className="text-[var(--c-danger)] hover:opacity-80"><XIcon size={13} /></button>
        </div>
      ) : contact.relacion === 'pendiente_enviada' ? (
        <span className="text-[9px] text-[var(--c-text-subtle)]">Enviada</span>
      ) : null}
    </div>
  );
}

// ─── Detalle del contacto ──────────────────────────────────────────────────

function ContactDetail({
  contact, busy, callDisabled, onMessage, onCall, onSilence, onRemove,
}: {
  contact: ContactUser;
  busy: boolean;
  /** true cuando hay una llamada activa/saliente (deshabilita los botones de llamada) */
  callDisabled?: boolean;
  onMessage: () => void;
  onCall: (mode: 'audio' | 'video') => void;
  onSilence: (sil: boolean) => void;
  onRemove: () => void;
}) {
  return (
    <div className="mx-auto max-w-2xl">
      <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--c-border)] bg-[var(--c-bg-soft)]">
        <div className="h-32 bg-gradient-to-r from-[var(--c-primary)] to-[var(--c-secondary)]" />
        <div className="-mt-12 px-6 pb-6">
          <div className="flex items-end gap-4">
            <div className="rounded-full ring-4 ring-[var(--c-bg-soft)]">
              <Avatar name={contact.nombre} url={contact.avatarUrl} size={88} />
            </div>
            <div className="flex-1 pb-1">
              <h2 className="text-xl font-semibold">{contact.nombre}</h2>
              <p className="text-sm text-[var(--c-text-muted)]">
                {contact.handle ? `@${contact.handle} · ` : ''}{contact.rol}
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" leading={<ChatIcon size={14} />} onClick={onMessage}>
                Mensaje
              </Button>
              <Button
                size="sm"
                variant="subtle"
                leading={<PhoneIcon size={14} />}
                disabled={callDisabled}
                onClick={() => onCall('audio')}
              >
                Llamar
              </Button>
              <Button
                size="sm"
                variant="subtle"
                leading={<VideoIcon size={14} />}
                disabled={callDisabled}
                onClick={() => onCall('video')}
              >
                Video
              </Button>
            </div>
          </div>

          {/* Stats */}
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
            <Stat label="Estado" value={
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: PRESENCE_COLOR[contact.presencia] }} />
                {PRESENCE_LABEL[contact.presencia]}
              </span>
            } />
            {contact.lastSeenAt && (
              <Stat label="Último acceso" value={relativeTime(contact.lastSeenAt)} />
            )}
            <Stat label="Rol" value={contact.rol} />
          </div>

          {/* Acciones sociales */}
          <div className="mt-5 flex items-center gap-2 border-t border-[var(--c-border)] pt-4">
            <Button
              size="sm"
              variant="subtle"
              loading={busy}
              leading={<BellIcon size={14} />}
              onClick={() => onSilence(!contact.silenciado)}
            >
              {contact.silenciado ? 'Desilenciar' : 'Silenciar'}
            </Button>
            <Button
              size="sm"
              variant="subtle"
              loading={busy}
              onClick={onRemove}
              className="ml-auto text-[var(--c-danger)] hover:bg-[var(--c-danger-soft)]"
            >
              Eliminar contacto
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Lista de solicitudes pendientes ──────────────────────────────────────

function PendingList({
  items, busy, onAccept, onReject,
}: {
  items: ContactUser[];
  busy: string | null;
  onAccept: (c: ContactUser) => void;
  onReject: (c: ContactUser) => void;
}) {
  if (!items.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
        <CheckIcon size={40} className="text-[var(--c-text-subtle)]" />
        <p className="text-sm text-[var(--c-text-muted)]">No tienes solicitudes pendientes.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-3">
      {items.map((c) => (
        <div
          key={c.id}
          className="flex items-center gap-4 rounded-[var(--radius-lg)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-4 py-3"
        >
          <div className="relative flex-none">
            <Avatar name={c.nombre} url={c.avatarUrl} size={44} />
            <span
              className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-[var(--c-bg-soft)]"
              style={{ background: PRESENCE_COLOR[c.presencia] }}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{c.nombre}</p>
            <p className="text-xs text-[var(--c-text-muted)]">
              {c.handle ? `@${c.handle} · ` : ''}{c.rol}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              loading={busy === c.solicitanteId}
              onClick={() => onAccept(c)}
            >
              Aceptar
            </Button>
            <Button
              size="sm"
              variant="subtle"
              loading={busy === c.solicitanteId}
              onClick={() => onReject(c)}
            >
              Rechazar
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-3 py-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">{label}</div>
      <div className="mt-0.5 text-sm">{value}</div>
    </div>
  );
}

function EmptyDetail() {
  return (
    <div className="flex h-full items-center justify-center text-center">
      <p className="text-sm text-[var(--c-text-muted)]">Selecciona un contacto para ver su perfil.</p>
    </div>
  );
}
