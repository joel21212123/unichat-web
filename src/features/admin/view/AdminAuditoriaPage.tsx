import { useEffect, useState } from 'react';
import { getAuditEvents, getAuditStats } from '../../admin-institucional/services/adminService';
import type { AuditEventAdmin } from '../../admin-institucional/types';
import { SearchIcon, FilterIcon, RefreshIcon, ShieldIcon } from '../../../shared/components/Icon';

const ACCIONES = ['Todas', 'LOGIN', 'LOGOUT', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'REJECT'];

function todayIso() { return new Date().toISOString().slice(0, 10); }
function thirtyDaysAgo() {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d.toISOString().slice(0, 10);
}

function PageSpinner() {
  return (
    <div className="flex h-48 items-center justify-center">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
    </div>
  );
}

const ACCION_BADGE: Record<string, string> = {
  LOGIN:   'bg-[var(--c-success)]/15 text-[var(--c-success)]',
  LOGOUT:  'bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]',
  CREATE:  'bg-[var(--c-primary-soft)] text-[var(--c-primary)]',
  UPDATE:  'bg-blue-500/10 text-blue-600',
  DELETE:  'bg-[var(--c-danger-soft)] text-[var(--c-danger)]',
  APPROVE: 'bg-[var(--c-success)]/15 text-[var(--c-success)]',
  REJECT:  'bg-[var(--c-warning)]/15 text-[var(--c-warning)]',
};

export function AdminAuditoriaPage() {
  const [events, setEvents] = useState<AuditEventAdmin[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [desde, setDesde] = useState(thirtyDaysAgo());
  const [hasta, setHasta] = useState(todayIso());
  const [accion, setAccion] = useState('Todas');
  const [busqueda, setBusqueda] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    Promise.all([
      getAuditEvents({ desde, hasta, accion: accion !== 'Todas' ? accion : undefined }),
      getAuditStats(desde, hasta),
    ]).then(([e, s]) => {
      setEvents(e);
      setStats(s);
    }).catch((err) => {
      setEvents([]);
      setStats({});
      setError(err instanceof Error ? err.message : 'No se pudo cargar la auditoria');
    }).finally(() => setLoading(false));
  };

  useEffect(load, [desde, hasta, accion]);

  const visible = busqueda
    ? events.filter((e) =>
        e.actor_nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
        e.entidad.toLowerCase().includes(busqueda.toLowerCase()) ||
        e.accion.toLowerCase().includes(busqueda.toLowerCase())
      )
    : events;

  const fmt = (iso: string) =>
    new Date(iso).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });

  return (
    <div className="p-8">

      {/* ── Page header ── */}
      <div className="mb-8 flex items-end justify-between border-b border-[var(--c-border)] pb-5">
        <div>
          <h1 className="text-[1.6rem] font-bold tracking-tight text-[var(--c-text)]">Auditoría</h1>
          <p className="mt-1 text-sm text-[var(--c-text-muted)]">
            Registro completo de acciones administrativas
          </p>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-[var(--c-text-muted)] shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition-all hover:border-[var(--c-primary)] hover:text-[var(--c-primary)]"
        >
          <RefreshIcon size={12} /> Actualizar
        </button>
      </div>

      {/* ── Action stat chips ── */}
      {Object.keys(stats).length > 0 && (
        <div className="mb-5 flex flex-wrap gap-2">
          {Object.entries(stats).map(([a, c]) => (
            <div
              key={a}
              className="flex items-center gap-2 rounded-full border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-3 py-1 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
            >
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${ACCION_BADGE[a] ?? 'bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]'}`}>
                {a}
              </span>
              <span className="font-semibold text-[var(--c-text)]">{c}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── Filters ── */}
      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <SearchIcon size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--c-text-subtle)]" />
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por actor, entidad o acción…"
            className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] pl-9 pr-3 text-sm transition-colors focus:border-[var(--c-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--c-primary-glow)]"
          />
        </div>
        <div className="flex items-center gap-2">
          <FilterIcon size={13} className="text-[var(--c-text-subtle)]" />
          <input
            type="date" value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="h-9 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
          />
          <span className="text-xs text-[var(--c-text-subtle)]">—</span>
          <input
            type="date" value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="h-9 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
          />
        </div>
        <select
          value={accion}
          onChange={(e) => setAccion(e.target.value)}
          className="h-9 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
        >
          {ACCIONES.map((a) => (
            <option key={a} value={a}>{a === 'Todas' ? 'Todas las acciones' : a}</option>
          ))}
        </select>
      </div>

      {/* ── Table ── */}
      {loading ? <PageSpinner /> : (
        <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)] shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
          {error && (
            <div className="border-b border-[var(--c-danger)]/20 bg-[var(--c-danger-soft)] px-4 py-3 text-sm font-medium text-[var(--c-danger)]">
              {error}
            </div>
          )}
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-left text-[10px] font-bold uppercase tracking-widest"
                style={{ background: '#1a2535', color: '#94a3b8' }}
              >
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Acción</th>
                <th className="px-4 py-3">Entidad</th>
                <th className="px-4 py-3">ID Entidad</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--c-border)] bg-[var(--c-bg-soft)]">
              {visible.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-sm text-[var(--c-text-subtle)]">
                    <div className="flex flex-col items-center gap-2">
                      <ShieldIcon size={28} className="text-[var(--c-text-subtle)] opacity-40" />
                      No hay eventos en el rango seleccionado.
                    </div>
                  </td>
                </tr>
              )}
              {visible.map((e) => (
                <tr key={e.id} className="transition-colors hover:bg-[var(--c-bg-raised)]">
                  <td className="px-4 py-2.5 text-xs text-[var(--c-text-muted)] whitespace-nowrap">
                    {fmt(e.created_at)}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-[var(--c-text)]">{e.actor_nombre}</td>
                  <td className="px-4 py-2.5">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${ACCION_BADGE[e.accion] ?? 'bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]'}`}>
                      {e.accion}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-[var(--c-text-muted)]">{e.entidad}</td>
                  <td className="px-4 py-2.5 font-mono text-[10px] text-[var(--c-text-subtle)]">
                    {e.entidad_id?.slice(0, 12)}…
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Footer count */}
          <div className="flex items-center justify-between border-t border-[var(--c-border)] bg-[var(--c-bg-raised)] px-4 py-2">
            <span className="text-xs text-[var(--c-text-subtle)]">
              {visible.length} evento{visible.length !== 1 ? 's' : ''} encontrado{visible.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
