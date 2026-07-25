import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SectionHeading } from '../academic/components/sidepanels/SidePanelSearch';
import { ServerIcon, HashIcon, SpeakerIcon, PlusIcon, LinkIcon } from '../../shared/components/Icon';
import { listMisEspacios, type Espacio } from './service';
import { CrearServidorModal } from './CrearServidorModal';

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Lista todos los servidores (espacios) a los que pertenece el usuario.
 * Punto de entrada al sistema de canales estilo Discord.
 */
export function ServidoresListPage() {
  const navigate = useNavigate();
  const [espacios, setEspacios] = useState<Espacio[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // ── Join input ──────────────────────────────────────────────────────────
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  const handleJoinServer = () => {
    const raw = joinCode.trim();
    if (!raw) return;
    // Extraer código: acepta URL completa o solo el código
    const match = raw.match(/\/join-server\/([^/?#]+)/);
    const code = safeDecode(match ? match[1] : raw).trim();
    if (code.length < 4) {
      setJoinError('Código demasiado corto');
      return;
    }
    setJoinCode('');
    setJoinError(null);
    navigate(`/app/join-server/${encodeURIComponent(code)}`);
  };

  const load = () => {
    setLoading(true);
    listMisEspacios()
      .then(setEspacios)
      .catch((e) => setError(e.message ?? 'Error al cargar servidores'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const sidebar = (
    <div className="py-2">
      <SectionHeading>Mis servidores · {espacios.length}</SectionHeading>
      <div className="space-y-0.5 px-2">
        {loading && Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded-md bg-[var(--c-bg-raised)]/60 mx-1" />
        ))}
        {!loading && espacios.map((e) => (
          <button
            key={e.id}
            onClick={() => navigate(`/app/servidor/${e.id}`)}
            className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left transition-colors text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]"
          >
            <span
              className="flex h-8 w-8 flex-none items-center justify-center rounded-lg text-[11px] font-bold text-white"
              style={{ background: `linear-gradient(135deg, ${e.colorHex}, color-mix(in oklch, ${e.colorHex} 60%, #000))` }}
            >
              {e.iconoTexto}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{e.nombre}</p>
              {e.cursoNombre && (
                <p className="truncate text-[10px] text-[var(--c-text-subtle)]">{e.cursoNombre}</p>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex h-full bg-[var(--c-bg)]">
      <aside className="w-56 flex-none overflow-y-auto border-r border-[var(--c-border)] bg-[var(--c-bg-soft)] py-2">
        {sidebar}
      </aside>
      <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex h-full flex-col">
        <header className="flex items-center gap-2 border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-3">
          <ServerIcon size={18} />
          <h1 className="text-lg font-semibold tracking-tight">Servidores</h1>
          {!loading && (
            <span className="ml-1 inline-flex items-center rounded-full bg-[var(--c-bg-raised)] px-2 py-0.5 text-[10px] text-[var(--c-text-muted)]">
              {espacios.length}
            </span>
          )}
          <div className="ml-auto">
            <button
              onClick={() => setCreateOpen(true)}
              className="flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              <PlusIcon size={11} /> Crear servidor
            </button>
          </div>
        </header>

        {/* ── Barra de invitación ──────────────────────────────── */}
        <div className="border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-2.5">
          <div className="flex items-center gap-2">
            <LinkIcon size={14} className="flex-none text-[var(--c-text-subtle)]" />
            <span className="flex-none text-xs font-medium text-[var(--c-text-muted)]">Unirse</span>
            <input
              value={joinCode}
              onChange={(e) => { setJoinCode(e.target.value); setJoinError(null); }}
              onKeyDown={(e) => e.key === 'Enter' && handleJoinServer()}
              placeholder="Pega el link o código de invitación"
              className="h-8 flex-1 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg)] px-3 text-xs focus:border-[var(--c-primary)] focus:outline-none"
            />
            <button
              onClick={handleJoinServer}
              disabled={!joinCode.trim()}
              className="flex h-8 items-center rounded-[var(--radius-sm)] bg-[var(--c-success,#22c55e)] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              Unirse
            </button>
          </div>
          {joinError && (
            <p className="mt-1.5 pl-6 text-[10px] text-[var(--c-danger)]">{joinError}</p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-8 py-6">
          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-28 animate-pulse rounded-[var(--radius-lg)] bg-[var(--c-bg-raised)]/60" />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-lg border border-[var(--c-danger)]/30 bg-[var(--c-danger-soft)] px-4 py-3 text-sm text-[var(--c-danger)]">
              {error}
            </div>
          ) : espacios.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-20 text-center">
              <div className="mb-4 text-5xl">🌐</div>
              <h3 className="text-lg font-semibold">No perteneces a ningún servidor todavía</h3>
              <p className="mt-2 max-w-sm text-sm text-[var(--c-text-muted)]">
                Crea tu propio servidor personal para comunidades, estudios o amigos.
              </p>
              <button
                onClick={() => setCreateOpen(true)}
                className="mt-5 flex items-center gap-2 rounded-[var(--radius-md)] bg-[var(--c-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
              >
                <PlusIcon size={15} /> Crear mi primer servidor
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {espacios.map((e) => (
                <EspacioCard
                  key={e.id}
                  espacio={e}
                  onClick={() => navigate(`/app/servidor/${e.id}`)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
      </div>
      {createOpen && <CrearServidorModal onClose={() => { setCreateOpen(false); load(); }} />}
    </div>
  );
}

// ── Tarjeta de servidor ────────────────────────────────────────────────────────

function EspacioCard({ espacio, onClick }: { espacio: Espacio; onClick: () => void }) {
  return (
    <article
      onClick={onClick}
      className="group cursor-pointer overflow-hidden rounded-[var(--radius-lg)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] transition-all hover:border-[var(--c-primary)]/40 hover:shadow-lg"
    >
      {/* Banner de color */}
      <div
        className="h-16"
        style={{ background: `linear-gradient(135deg, ${espacio.colorHex}, color-mix(in oklch, ${espacio.colorHex} 50%, #000))` }}
      />

      <div className="-mt-8 px-4 pb-4">
        {/* Ícono del servidor */}
        <span
          className="flex h-14 w-14 items-center justify-center rounded-2xl border-4 border-[var(--c-bg-soft)] text-lg font-bold text-white"
          style={{ background: `linear-gradient(135deg, ${espacio.colorHex}, color-mix(in oklch, ${espacio.colorHex} 60%, #000))` }}
        >
          {espacio.iconoTexto}
        </span>

        <h3 className="mt-2 text-sm font-bold leading-tight group-hover:text-[var(--c-primary)] transition-colors">
          {espacio.nombre}
        </h3>
        {espacio.cursoNombre && (
          <p className="mt-0.5 text-xs text-[var(--c-text-subtle)]">{espacio.cursoNombre}</p>
        )}
        {espacio.descripcion && (
          <p className="mt-2 line-clamp-2 text-xs text-[var(--c-text-muted)]">{espacio.descripcion}</p>
        )}

        <div className="mt-3 flex items-center gap-3 text-[10px] text-[var(--c-text-subtle)]">
          <span className="flex items-center gap-1">
            <HashIcon size={10} /> Texto
          </span>
          <span className="flex items-center gap-1">
            <SpeakerIcon size={10} /> Voz
          </span>
        </div>
      </div>
    </article>
  );
}
