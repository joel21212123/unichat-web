import { useEffect, useState } from 'react';
import {
  getSolicitudesDerivadas, resolverSolicitudDerivada, resolverEliminacionDerivada,
} from '../../admin-institucional/services/adminService';
import type { TicketAdmin, TipoSolicitud } from '../../admin-institucional/types';
import { CheckIcon, XIcon, RefreshIcon, AlertTriangleIcon, ClipboardIcon } from '../../../shared/components/Icon';
import { relativeTime } from '../../../shared/utils/time';

const TIPO_CFG: Record<TipoSolicitud, { label: string; cls: string }> = {
  eliminacion:  { label: 'Eliminación',  cls: 'bg-red-500/15 text-red-600' },
  suspension:   { label: 'Suspensión',   cls: 'bg-amber-500/15 text-amber-600' },
  reactivacion: { label: 'Reactivación', cls: 'bg-emerald-500/15 text-emerald-600' },
};

function TipoBadge({ tipo }: { tipo: TipoSolicitud | null | undefined }) {
  if (!tipo) return null;
  const cfg = TIPO_CFG[tipo];
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

function PageSpinner() {
  return (
    <div className="flex h-48 items-center justify-center">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
    </div>
  );
}

function DetailPanel({ ticket, onAction }: { ticket: TicketAdmin; onAction: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const esEliminacion = ticket.tipo_solicitud === 'eliminacion';

  const handleDecision = async (decision: 'aprobar' | 'rechazar') => {
    setBusy(true); setError(null);
    try {
      if (esEliminacion) await resolverEliminacionDerivada(ticket.id, decision);
      else await resolverSolicitudDerivada(ticket.id, decision);
      onAction();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo resolver');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col px-5 py-5">
      <div className="mb-1 flex items-center gap-2">
        <TipoBadge tipo={ticket.tipo_solicitud} />
        {ticket.codigo_seguimiento && (
          <span className="font-mono text-[10px] text-[var(--c-text-subtle)]">#{ticket.codigo_seguimiento}</span>
        )}
      </div>
      <h2 className="text-base font-bold text-[var(--c-text)]">{ticket.nombre_usuario}</h2>
      <p className="mt-0.5 text-xs text-[var(--c-text-muted)]">
        {ticket.email_usuario}{ticket.rol_usuario ? ` · ${ticket.rol_usuario}` : ''}
      </p>

      {esEliminacion && (
        <div className="mt-4 rounded-[var(--radius-sm)] border border-[var(--c-danger)]/30 bg-[var(--c-danger-soft)] px-3 py-2.5 text-xs text-[var(--c-danger)]">
          <strong>Acción irreversible.</strong> Al aprobar, la cuenta se eliminará definitivamente de la base de datos, sin estado pendiente residual.
        </div>
      )}

      {ticket.descripcion && (
        <div className="mt-4">
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--c-text-subtle)]">Motivo original</p>
          <div className="rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-3 py-2.5 text-sm text-[var(--c-text)]">
            {ticket.descripcion}
          </div>
        </div>
      )}

      <p className="mt-4 text-[11px] text-[var(--c-text-subtle)]">
        Aprobada por Soporte Técnico
        {ticket.derivado_admin_uni_at ? ` · derivada ${relativeTime(ticket.derivado_admin_uni_at)}` : ''}
      </p>

      {error && <p className="mt-3 text-xs text-[var(--c-danger)]">{error}</p>}

      <div className="mt-auto flex gap-2 pt-6">
        <button
          onClick={() => handleDecision('aprobar')}
          disabled={busy}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--c-success)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
        >
          <CheckIcon size={14} /> Aprobar
        </button>
        <button
          onClick={() => handleDecision('rechazar')}
          disabled={busy}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--c-danger)] px-4 py-2 text-sm font-semibold text-[var(--c-danger)] hover:bg-[var(--c-danger-soft)] disabled:opacity-50"
        >
          <XIcon size={14} /> Rechazar
        </button>
      </div>
    </div>
  );
}

export function AdminSolicitudesDerivadasPage() {
  const [tickets, setTickets] = useState<TicketAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<TicketAdmin | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const rows = await getSolicitudesDerivadas();
      setTickets(rows);
      setSelected(null);
    } catch {
      setTickets([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="flex h-full overflow-hidden">
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden border-r border-[var(--c-border)]">
        <div className="shrink-0 border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-bold text-[var(--c-text)]">Solicitudes de Soporte</h1>
              <p className="mt-0.5 text-xs text-[var(--c-text-muted)]">
                Suspensión, reactivación y eliminación aprobadas por Soporte Técnico — decisión final
              </p>
            </div>
            <button
              onClick={load}
              className="flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-3 py-1.5 text-xs font-medium text-[var(--c-text-muted)] transition-all hover:border-[var(--c-primary)] hover:text-[var(--c-primary)]"
            >
              <RefreshIcon size={12} /> Actualizar
            </button>
          </div>
          {tickets.length > 0 && (
            <div className="mt-3 flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--c-warning)]/30 bg-[var(--c-warning)]/10 px-3 py-2 text-xs text-[var(--c-warning)]">
              <AlertTriangleIcon size={13} />
              <span><strong>{tickets.length}</strong> solicitud(es) esperando decisión final</span>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-auto">
          {loading ? <PageSpinner /> : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10">
                <tr className="text-left text-[10px] font-bold uppercase tracking-widest" style={{ background: '#1a2535', color: '#94a3b8' }}>
                  <th className="px-4 py-3">Usuario</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Rol</th>
                  <th className="px-4 py-3">Derivada</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--c-border)] bg-[var(--c-bg-soft)]">
                {tickets.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-14 text-center text-sm text-[var(--c-text-subtle)]">
                      <div className="flex flex-col items-center gap-2">
                        <ClipboardIcon size={28} className="opacity-30" />
                        Sin solicitudes derivadas de Soporte.
                      </div>
                    </td>
                  </tr>
                )}
                {tickets.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setSelected(t)}
                    className={[
                      'cursor-pointer transition-colors',
                      selected?.id === t.id ? 'bg-[var(--c-primary-soft)]' : 'hover:bg-[var(--c-bg-raised)]',
                    ].join(' ')}
                  >
                    <td className="px-4 py-3 font-medium text-[var(--c-text)]">{t.nombre_usuario}</td>
                    <td className="px-4 py-3"><TipoBadge tipo={t.tipo_solicitud} /></td>
                    <td className="px-4 py-3 text-xs text-[var(--c-text-muted)]">{t.rol_usuario ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-[var(--c-text-subtle)]">
                      {t.derivado_admin_uni_at ? relativeTime(t.derivado_admin_uni_at) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="w-80 shrink-0 bg-[var(--c-bg-soft)]">
        {selected ? (
          <DetailPanel key={selected.id} ticket={selected} onAction={load} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]">
              <ClipboardIcon size={22} />
            </div>
            <p className="text-sm font-medium text-[var(--c-text-muted)]">Selecciona una solicitud</p>
            <p className="text-xs text-[var(--c-text-subtle)]">para revisar y tomar la decisión final.</p>
          </div>
        )}
      </div>
    </div>
  );
}
