import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AcademicLayout } from '../components/AcademicLayout';
import { SectionHeading, SidePanelSearch } from '../components/sidepanels/SidePanelSearch';
import { MicIcon, PhoneIcon, PlusIcon, SearchIcon, GlobeIcon, XIcon } from '../../../shared/components/Icon';
import { useAppContext } from '../../../app/providers/ContextProvider';
import { useSession } from '../../../app/providers/SessionProvider';
import { VozRoom } from '../../voz/VozRoom';
import { getLiveKitToken, listVozChannels, type CanalVoz } from '../../voz/service';

// ── Estado de sala activa ─────────────────────────────────────────────────────

interface RoomState {
  token: string;
  url: string;
  /** UUID del canal académico — presente solo en canales académicos */
  canalId?: string;
}

// ── Panel académico ───────────────────────────────────────────────────────────

function AcademicVozPanel() {
  const { user } = useSession();
  const [searchParams] = useSearchParams();
  const chParam = searchParams.get('ch'); // canal ID enviado desde ExplorarPage

  const [q, setQ]                   = useState('');
  const [channels, setChannels]     = useState<CanalVoz[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(true);
  const [active, setActive]         = useState<CanalVoz | null>(null);
  const [room, setRoom]             = useState<RoomState | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [connectErr, setConnectErr] = useState<string | null>(null);

  // Evita disparar el auto-connect más de una vez
  const didAutoConnect = useRef(false);

  useEffect(() => {
    let alive = true;
    listVozChannels()
      .then((data) => {
        if (!alive) return;
        setChannels(data);
        // Si llegamos con ?ch=ID, pre-seleccionar ese canal; si no, el primero
        const target = chParam ? data.find((c) => c.id === chParam) ?? data[0] : data[0];
        if (target) setActive(target);
      })
      .catch(() => { if (alive) setChannels([]); })
      .finally(() => { if (alive) setLoadingChannels(false); });
    return () => { alive = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);  // solo al montar; chParam se captura vía ref en el siguiente effect

  // Auto-conectar cuando llegamos desde ExplorarPage con ?ch=ID
  useEffect(() => {
    if (
      !chParam ||
      didAutoConnect.current ||
      loadingChannels ||
      !active ||
      active.id !== chParam ||
      !user
    ) return;
    didAutoConnect.current = true;
    connect(active);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chParam, active, loadingChannels, user]);

  const connect = useCallback(async (ch: CanalVoz) => {
    if (!user) return;
    setConnecting(true);
    setConnectErr(null);
    try {
      const nombre = (user.user_metadata?.nombre as string | undefined) ?? user.email ?? 'Usuario';
      const data = await getLiveKitToken(`unichat-canal-${ch.id}`, nombre, user.id);
      setActive(ch);
      setRoom({ token: data.token, url: data.url, canalId: ch.id });
    } catch (e) {
      setConnectErr(e instanceof Error ? e.message : 'No se pudo conectar');
    } finally {
      setConnecting(false);
    }
  }, [user]);

  const disconnect = useCallback(() => setRoom(null), []);

  const filtered = channels.filter((v) =>
    (v.nombre + ' ' + (v.cursoNombre ?? '') + ' ' + (v.espacioNombre ?? ''))
      .toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <AcademicLayout
      side={
        <div>
          <SidePanelSearch value={q} onChange={setQ} placeholder="Buscar canal o curso…" />
          <SectionHeading>Canales de voz · {filtered.length}</SectionHeading>

          {loadingChannels ? (
            <p className="px-4 py-3 text-xs text-[var(--c-text-subtle)]">Cargando…</p>
          ) : filtered.length === 0 ? (
            <p className="px-4 py-3 text-xs text-[var(--c-text-subtle)]">
              {q ? 'Sin resultados' : 'No hay canales de voz activos.'}
            </p>
          ) : (
            <div className="space-y-0.5">
              {filtered.map((v) => {
                const isActive = active?.id === v.id;
                const inThis   = !!room && active?.id === v.id;
                return (
                  <button
                    key={v.id}
                    onClick={() => { setActive(v); if (room) disconnect(); }}
                    className={[
                      'mx-2 flex w-[calc(100%-1rem)] items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
                      isActive
                        ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
                        : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
                    ].join(' ')}
                  >
                    <MicIcon size={14} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium">{v.nombre}</div>
                      {(v.cursoNombre ?? v.espacioNombre) && (
                        <div className="truncate text-[10px] text-[var(--c-text-subtle)]">
                          {v.cursoNombre ?? v.espacioNombre}
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] text-[var(--c-text-subtle)]">{v.participantes}</span>
                    {inThis && <span className="h-2 w-2 rounded-full bg-[var(--c-success)]" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      }
    >
      <div className="flex h-full flex-col">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-3">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[var(--c-text-subtle)]">Canal de voz · Académico</div>
            <h1 className="text-lg font-semibold tracking-tight">{active?.nombre ?? '—'}</h1>
            {(active?.cursoNombre ?? active?.espacioNombre) && (
              <p className="text-xs text-[var(--c-text-subtle)]">{active.cursoNombre ?? active.espacioNombre}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {room ? (
              <button
                onClick={disconnect}
                className="flex h-9 items-center gap-2 rounded-md bg-[var(--c-danger)] px-3 text-xs font-semibold text-white hover:opacity-90"
              >
                <PhoneIcon size={14} /> Desconectar
              </button>
            ) : (
              <button
                onClick={() => active && connect(active)}
                disabled={!active || connecting}
                className="flex h-9 items-center gap-2 rounded-md bg-[var(--c-success)] px-3 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                <PhoneIcon size={14} />
                {connecting ? 'Conectando…' : 'Conectar'}
              </button>
            )}
          </div>
        </header>

        {connectErr && (
          <div className="mx-6 mt-3 rounded-lg border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-2 text-xs text-[var(--c-danger)]">
            {connectErr}
          </div>
        )}

        {/* Contenido */}
        <div className="flex-1 overflow-hidden">
          {room && active ? (
            <VozRoom
              token={room.token}
              serverUrl={room.url}
              channelName={active.nombre}
              canalId={room.canalId}
              userId={user?.id}
              onLeave={disconnect}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-3 text-5xl">🎙️</div>
              <h3 className="text-base font-semibold">
                {active ? active.nombre : 'Selecciona un canal'}
              </h3>
              <p className="mt-2 max-w-md text-sm text-[var(--c-text-muted)]">
                {active
                  ? 'Haz clic en Conectar para unirte al canal de voz.'
                  : 'Elige un canal de la lista para empezar.'}
              </p>
              {active && (
                <button
                  onClick={() => connect(active)}
                  disabled={connecting}
                  className="mt-4 flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--c-success)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
                >
                  <PhoneIcon size={15} />
                  {connecting ? 'Conectando…' : 'Conectar'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </AcademicLayout>
  );
}

// ── Panel personal ────────────────────────────────────────────────────────────

interface PersonalChannel { id: string; nombre: string; description: string; }

function generateId() { return Math.random().toString(36).slice(2, 9); }

const LS_PERSONAL_CHANNELS = 'unichat.personal-channels';

function PersonalVozPanel() {
  const { user } = useSession();
  const navigate = useNavigate();

  // Persiste los canales personales en localStorage para que sobrevivan recargas
  const [channels, setChannels] = useState<PersonalChannel[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(LS_PERSONAL_CHANNELS) ?? '[]') as PersonalChannel[];
    } catch { return []; }
  });
  const [active, setActive]     = useState<PersonalChannel | null>(null);
  const [room, setRoom]         = useState<RoomState | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [connectErr, setConnectErr] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin]     = useState(false);
  const [newName, setNewName]       = useState('');
  const [newDesc, setNewDesc]       = useState('');
  const [joinInput, setJoinInput]   = useState('');

  const userName = (user?.user_metadata?.nombre as string | undefined) ?? user?.email ?? 'Usuario';

  // Persistir canales cuando cambian
  useEffect(() => {
    localStorage.setItem(LS_PERSONAL_CHANNELS, JSON.stringify(channels));
  }, [channels]);

  const connect = useCallback(async (ch: PersonalChannel) => {
    if (!user) return;
    setConnecting(true);
    setConnectErr(null);
    try {
      const data = await getLiveKitToken(`unichat-personal-${ch.id}`, userName, user.id);
      setActive(ch);
      setRoom(data);
    } catch (e) {
      setConnectErr(e instanceof Error ? e.message : 'No se pudo conectar');
    } finally {
      setConnecting(false);
    }
  }, [user, userName]);

  const disconnect = useCallback(() => setRoom(null), []);

  const handleCreate = () => {
    if (!newName.trim()) return;
    const ch: PersonalChannel = { id: generateId(), nombre: newName.trim(), description: newDesc.trim() };
    setChannels((p) => [...p, ch]);
    setActive(ch);
    setNewName(''); setNewDesc('');
    setShowCreate(false);
  };

  const handleJoin = () => {
    if (!joinInput.trim()) return;
    const existing = channels.find((c) => c.nombre.toLowerCase() === joinInput.trim().toLowerCase());
    if (existing) {
      setActive(existing);
    } else {
      const ch: PersonalChannel = { id: generateId(), nombre: joinInput.trim(), description: '' };
      setChannels((p) => [...p, ch]);
      setActive(ch);
    }
    setJoinInput(''); setShowJoin(false);
  };

  const handleDelete = (id: string) => {
    setChannels((p) => p.filter((c) => c.id !== id));
    if (active?.id === id) { setActive(null); setRoom(null); }
  };

  return (
    <AcademicLayout
      side={
        <div>
          <div className="space-y-1.5 px-3 py-2">
            <button
              onClick={() => setShowCreate(true)}
              className="flex w-full items-center gap-2 rounded-md bg-[var(--c-primary)] px-3 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              <PlusIcon size={13} /> Crear canal personal
            </button>
            <button
              onClick={() => setShowJoin(true)}
              className="flex w-full items-center gap-2 rounded-md border border-[var(--c-border)] px-3 py-2 text-xs text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]"
            >
              <SearchIcon size={13} /> Unirse por nombre
            </button>
            <button
              onClick={() => navigate('/app/explorar')}
              className="flex w-full items-center gap-2 rounded-md border border-[var(--c-border)] px-3 py-2 text-xs text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]"
            >
              <GlobeIcon size={13} /> Explorar canales públicos
            </button>
          </div>

          <SectionHeading>Mis canales · {channels.length}</SectionHeading>
          <div className="space-y-0.5">
            {channels.length === 0 && (
              <p className="px-4 py-3 text-xs text-[var(--c-text-subtle)]">Crea o únete a un canal de voz.</p>
            )}
            {channels.map((ch) => (
              <div
                key={ch.id}
                className={[
                  'group mx-2 flex w-[calc(100%-1rem)] items-center gap-2 rounded-md px-2 py-1.5 transition-colors',
                  active?.id === ch.id ? 'bg-[var(--c-primary-soft)]' : 'hover:bg-[var(--c-bg-raised)]',
                ].join(' ')}
              >
                <button onClick={() => { setActive(ch); if (room) disconnect(); }} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                  <MicIcon size={14} className={active?.id === ch.id ? 'text-[var(--c-primary)]' : 'text-[var(--c-text-muted)]'} />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium">{ch.nombre}</div>
                    {ch.description && <div className="truncate text-[10px] text-[var(--c-text-subtle)]">{ch.description}</div>}
                  </div>
                </button>
                <button onClick={() => handleDelete(ch.id)} className="hidden rounded p-0.5 text-[var(--c-text-subtle)] hover:text-[var(--c-danger)] group-hover:block">
                  <XIcon size={11} />
                </button>
              </div>
            ))}
          </div>
        </div>
      }
    >
      <div className="flex h-full flex-col">
        {active ? (
          <>
            <header className="flex items-center justify-between border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[var(--c-text-subtle)]">Canal personal</div>
                <h1 className="text-lg font-semibold tracking-tight">{active.nombre}</h1>
                {active.description && <p className="text-xs text-[var(--c-text-subtle)]">{active.description}</p>}
              </div>
              {room ? (
                <button onClick={disconnect} className="flex h-9 items-center gap-2 rounded-md bg-[var(--c-danger)] px-3 text-xs font-semibold text-white hover:opacity-90">
                  <PhoneIcon size={14} /> Desconectar
                </button>
              ) : (
                <button onClick={() => connect(active)} disabled={connecting} className="flex h-9 items-center gap-2 rounded-md bg-[var(--c-success)] px-3 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50">
                  <PhoneIcon size={14} /> {connecting ? 'Conectando…' : 'Conectar'}
                </button>
              )}
            </header>

            {connectErr && (
              <div className="mx-6 mt-3 rounded-lg border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-2 text-xs text-[var(--c-danger)]">
                {connectErr}
              </div>
            )}

            {/* Comparte el nombre del canal */}
            {!room && (
              <div className="border-b border-[var(--c-border)] bg-[var(--c-bg-soft)]/50 px-6 py-2">
                <p className="text-[10px] text-[var(--c-text-subtle)]">Comparte este nombre para que otros se unan:</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate text-xs text-[var(--c-text-muted)]">{active.nombre}</code>
                  <button
                    onClick={() => navigator.clipboard.writeText(active.nombre)}
                    className="shrink-0 rounded px-2 py-0.5 text-[10px] text-[var(--c-primary)] hover:bg-[var(--c-primary-soft)]"
                  >
                    Copiar
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-hidden">
              {room ? (
                <VozRoom
                  token={room.token}
                  serverUrl={room.url}
                  channelName={active.nombre}
                  onLeave={disconnect}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center text-center px-8">
                  <div className="mb-3 text-5xl">🎙️</div>
                  <h3 className="text-base font-semibold">Canal listo</h3>
                  <p className="mt-2 max-w-md text-sm text-[var(--c-text-muted)]">
                    Haz clic en <strong>Conectar</strong> para entrar. Cualquier persona con el mismo nombre de canal puede unirse.
                  </p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center px-8 text-center">
            <div className="mb-4 text-5xl">🎙️</div>
            <h3 className="text-lg font-semibold">Canales de voz personales</h3>
            <p className="mt-2 max-w-sm text-sm text-[var(--c-text-muted)]">
              Crea tu propio canal y conéctate con quien quieras — voz, video y pantalla compartida en tiempo real.
            </p>
            <div className="mt-6 flex gap-3">
              <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--c-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
                <PlusIcon size={15} /> Crear canal
              </button>
              <button onClick={() => setShowJoin(true)} className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--c-border)] px-5 py-2.5 text-sm text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]">
                <SearchIcon size={15} /> Unirse
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal crear */}
      {showCreate && (
        <div className="uc-modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="uc-modal-panel w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
              <h3 className="text-base font-semibold">Nuevo canal personal</h3>
              <button onClick={() => setShowCreate(false)} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]"><XIcon size={16} /></button>
            </div>
            <div className="space-y-4 p-5">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">Nombre del canal</span>
                <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleCreate()} placeholder="Ej: estudio-fin-de-semana" className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">Descripción (opcional)</span>
                <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="¿Para qué es este canal?" className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none" />
              </label>
              <div className="flex justify-end gap-2 border-t border-[var(--c-border)] pt-4">
                <button onClick={() => setShowCreate(false)} className="rounded-[var(--radius-sm)] px-3 py-1.5 text-sm text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]">Cancelar</button>
                <button onClick={handleCreate} disabled={!newName.trim()} className="rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-4 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">Crear canal</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal unirse */}
      {showJoin && (
        <div className="uc-modal-backdrop" onClick={() => setShowJoin(false)}>
          <div className="uc-modal-panel w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
              <h3 className="text-base font-semibold">Unirse a canal</h3>
              <button onClick={() => setShowJoin(false)} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]"><XIcon size={16} /></button>
            </div>
            <div className="space-y-4 p-5">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">Nombre del canal</span>
                <input autoFocus value={joinInput} onChange={(e) => setJoinInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleJoin()} placeholder="nombre-del-canal" className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none" />
              </label>
              <div className="flex justify-end gap-2 border-t border-[var(--c-border)] pt-4">
                <button onClick={() => setShowJoin(false)} className="rounded-[var(--radius-sm)] px-3 py-1.5 text-sm text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]">Cancelar</button>
                <button onClick={handleJoin} disabled={!joinInput.trim()} className="rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-4 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">Unirse</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AcademicLayout>
  );
}

// ── Export principal ──────────────────────────────────────────────────────────

export function VozPage() {
  const { context } = useAppContext();
  return context === 'personal' ? <PersonalVozPanel /> : <AcademicVozPanel />;
}
