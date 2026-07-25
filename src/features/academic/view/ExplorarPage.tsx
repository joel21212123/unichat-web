import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { GlobeIcon, MicIcon, SearchIcon, HashIcon, UsersIcon, ChevronLeftIcon, ChevronRightIcon } from '../../../shared/components/Icon';
import { db } from '../../../shared/lib/supabase';
import { useAppContext, type AppContext } from '../../../app/providers/ContextProvider';

// ── Tipos ─────────────────────────────────────────────────────────────────────

interface CanalPublico {
  id: string;
  nombre: string;
  descripcion: string | null;
  tipo: 'voz' | 'texto';
  espacioNombre: string | null;
  cursoNombre: string | null;
  participantes: number;
}

// ── Servicio ──────────────────────────────────────────────────────────────────


async function listCanalesPublicos(context: AppContext): Promise<CanalPublico[]> {
  const { data: canales, error } = await db('chat')
    .from('canal')
    .select('id, nombre, descripcion, tipo, espacio_id')
    .eq('activo', true)
    .order('posicion');

  if (error || !canales?.length) return [];

  const rows = canales as any[];

  // Resolver nombres de espacio/curso
  const espacioIds = [...new Set(rows.filter((r) => r.espacio_id).map((r) => r.espacio_id as string))];
  const espacioMap: Record<string, { nombre: string; curso_id: string | null; tipo: string }> = {};
  if (espacioIds.length) {
    const { data: espacios } = await db('chat')
      .from('espacio')
      .select('id, nombre, curso_id, tipo')
      .eq('activo', true)
      .in('id', espacioIds);
    for (const e of (espacios ?? []) as any[]) {
      espacioMap[e.id] = { nombre: e.nombre, curso_id: e.curso_id, tipo: e.tipo };
    }
  }

  // Los espacios académicos son administrados por la universidad y nunca se
  // mezclan con la sección Personal. Los espacios libres pertenecen a Personal.
  const scopedRows = rows.filter((row) => {
    const espacio = row.espacio_id ? espacioMap[row.espacio_id] : null;
    return context === 'academico'
      ? espacio?.tipo === 'academico'
      : espacio?.tipo === 'libre';
  });
  if (!scopedRows.length) return [];

  // Contar participantes únicamente de los canales visibles en este contexto.
  const canalIds = scopedRows.map((r) => r.id);
  const { data: parts } = await db('chat')
    .from('sala_voz_participante')
    .select('canal_id')
    .in('canal_id', canalIds);
  const partCount: Record<string, number> = {};
  for (const p of (parts ?? []) as any[]) {
    partCount[p.canal_id] = (partCount[p.canal_id] ?? 0) + 1;
  }

  const cursoIds = [...new Set(scopedRows
    .map((row) => row.espacio_id ? espacioMap[row.espacio_id]?.curso_id : null)
    .filter((id): id is string => Boolean(id)))];
  const cursoMap: Record<string, string> = {};
  if (cursoIds.length) {
    const { data: cursos } = await db('academic')
      .from('curso')
      .select('id, nombre')
      .in('id', cursoIds);
    for (const c of (cursos ?? []) as any[]) cursoMap[c.id] = c.nombre;
  }

  return scopedRows.map((c) => {
    const espacio = c.espacio_id ? espacioMap[c.espacio_id] : null;
    return {
      id: c.id,
      nombre: c.nombre,
      descripcion: c.descripcion ?? null,
      tipo: (c.tipo === 'voz' ? 'voz' : 'texto') as 'voz' | 'texto',
      espacioNombre: espacio?.nombre ?? null,
      cursoNombre: espacio?.curso_id ? (cursoMap[espacio.curso_id] ?? null) : null,
      participantes: partCount[c.id] ?? 0,
    };
  });
}

// ── Componente tarjeta ────────────────────────────────────────────────────────

function ChannelCard({ ch, onJoin }: { ch: CanalPublico; onJoin: (ch: CanalPublico) => void }) {
  const subtitle = ch.cursoNombre ?? ch.espacioNombre;
  return (
    <div className="group flex items-center gap-4 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-4 py-3.5 transition-all hover:border-[var(--c-primary)]/40 hover:shadow-sm">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--c-primary-soft)]">
        {ch.tipo === 'voz' ? (
          <MicIcon size={18} className="text-[var(--c-primary)]" />
        ) : (
          <HashIcon size={18} className="text-[var(--c-primary)]" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-tight">{ch.nombre}</p>
        {ch.descripcion && (
          <p className="mt-0.5 truncate text-xs text-[var(--c-text-subtle)]">{ch.descripcion}</p>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-[var(--c-text-subtle)]">
          <span className="flex items-center gap-1">
            <UsersIcon size={10} />
            {ch.participantes} activo{ch.participantes !== 1 ? 's' : ''}
          </span>
          {subtitle && (
            <span className="rounded-full border border-[var(--c-border)] px-2 py-0.5 capitalize">
              {subtitle}
            </span>
          )}
        </div>
      </div>

      <button
        onClick={() => onJoin(ch)}
        className="flex shrink-0 items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-3 py-1.5 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 hover:opacity-90"
      >
        Unirse <ChevronRightIcon size={12} />
      </button>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────

export function ExplorarPage() {
  const { context } = useAppContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'todos' | 'voz' | 'texto'>('todos');
  const [channels, setChannels] = useState<CanalPublico[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    listCanalesPublicos(context)
      .then((data) => { if (active) setChannels(data); })
      .catch(() => { if (active) setChannels([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [context]);

  const visible = channels.filter((ch) => {
    const q = search.toLowerCase();
    const matchesSearch =
      ch.nombre.toLowerCase().includes(q) ||
      (ch.descripcion ?? '').toLowerCase().includes(q) ||
      (ch.cursoNombre ?? '').toLowerCase().includes(q) ||
      (ch.espacioNombre ?? '').toLowerCase().includes(q);
    const matchesFilter = filter === 'todos' || ch.tipo === filter;
    return matchesSearch && matchesFilter;
  });

  const handleJoin = (ch: CanalPublico) => {
    navigate(`/app/voz?ch=${ch.id}`);
  };

  const handleBack = () => {
    if (location.key === 'default') navigate('/app/voz', { replace: true });
    else navigate(-1);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="border-b border-[var(--c-border)] bg-[var(--c-bg)] px-6 py-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Volver al panel anterior"
            title="Volver"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--c-border)] bg-[var(--c-bg-soft)] text-[var(--c-text-muted)] transition-colors hover:border-[var(--c-primary)] hover:text-[var(--c-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--c-primary)]"
          >
            <ChevronLeftIcon size={19} />
          </button>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--c-primary-soft)]">
            <GlobeIcon size={18} className="text-[var(--c-primary)]" />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight">Explorar canales</h1>
            <p className="text-xs text-[var(--c-text-subtle)]">Descubre y únete a canales públicos de la comunidad</p>
          </div>
        </div>

        {/* Buscador + filtros */}
        <div className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <SearchIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--c-text-subtle)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar canales…"
              className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] pl-8 pr-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
            />
          </div>
          <div className="flex gap-1 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-1">
            {(['todos', 'voz', 'texto'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={[
                  'rounded-[var(--radius-sm)] px-3 py-1 text-xs font-medium capitalize transition-colors',
                  filter === f
                    ? 'bg-[var(--c-primary)] text-white'
                    : 'text-[var(--c-text-muted)] hover:text-[var(--c-text)]',
                ].join(' ')}
              >
                {f === 'todos' ? 'Todos' : f === 'voz' ? 'Voz' : 'Texto'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Lista */}
      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-sm text-[var(--c-text-subtle)]">
            Cargando canales…
          </div>
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="mb-2 text-3xl">🔍</p>
            <p className="font-semibold">Sin resultados</p>
            <p className="mt-1 text-sm text-[var(--c-text-muted)]">
              {search
                ? `No hay canales que coincidan con "${search}"`
                : 'No hay canales públicos activos en este momento.'}
            </p>
          </div>
        ) : (
          <>
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              {visible.length} canal{visible.length !== 1 ? 'es' : ''}
            </p>
            <div className="space-y-2">
              {visible.map((ch) => (
                <ChannelCard key={ch.id} ch={ch} onJoin={handleJoin} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
