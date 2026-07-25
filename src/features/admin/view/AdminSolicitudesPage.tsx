import { useEffect, useState } from 'react';
import {
  getSolicitudesUni, getSolicitudesSuper,
  aprobarSolicitudUni, rechazarSolicitudUni,
  aprobarSolicitudSuper, rechazarSolicitudSuper,
} from '../../admin-institucional/services/adminService';
import type { TicketAdmin, TipoSolicitud, TicketEstado } from '../../admin-institucional/types';
import {
  CheckIcon, XIcon, RefreshIcon, AlertTriangleIcon, ClipboardIcon,
} from '../../../shared/components/Icon';
import { useSession } from '../../../app/providers/SessionProvider';
import { relativeTime } from '../../../shared/utils/time';

/* ─── Badge helpers ──────────────────────────────────────────────── */

const TIPO_CFG: Record<TipoSolicitud, { label: string; cls: string }> = {
  eliminacion:  { label: 'Eliminación',  cls: 'bg-red-500/15 text-red-600' },
  suspension:   { label: 'Suspensión',   cls: 'bg-amber-500/15 text-amber-600' },
  reactivacion: { label: 'Reactivación', cls: 'bg-emerald-500/15 text-emerald-600' },
};

const ESTADO_CFG: Record<TicketEstado, { label: string; cls: string }> = {
  abierto:  { label: 'Abierto',   cls: 'bg-[var(--c-warning)]/15 text-[var(--c-warning)]' },
  leido:    { label: 'Leído',     cls: 'bg-blue-500/10 text-blue-600' },
  en_curso: { label: 'En curso',  cls: 'bg-violet-500/10 text-violet-600' },
  resuelto: { label: 'Resuelto',  cls: 'bg-[var(--c-success)]/15 text-[var(--c-success)]' },
  cerrado:  { label: 'Cerrado',   cls: 'bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]' },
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

function EstadoBadge({ estado }: { estado: TicketEstado }) {
  const cfg = ESTADO_CFG[estado] ?? { label: estado, cls: '' };
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

/* ─── Spinner ────────────────────────────────────────────────────── */

function PageSpinner() {
  return (
    <div className="flex h-48 items-center justify-center">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
    </div>
  );
}

/* ─── Rechazo modal ──────────────────────────────────────────────── */

interface RechazarModalProps {
  ticket: TicketAdmin;
  onConfirm: (motivo: string) => void;
  onCancel: () => void;
  loading: boolean;
}

function RechazarModal({ ticket, onConfirm, onCancel, loading }: RechazarModalProps) {
  const [motivo, setMotivo] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.15)]">
        <h3 className="text-base font-bold text-[var(--c-danger)]">Rechazar solicitud</h3>
        <p className="mt-1 text-sm text-[var(--c-text-muted)]">
          Solicitante: <strong>{ticket.nombre_usuario}</strong> — <TipoBadge tipo={ticket.tipo_solicitud} />
        </p>
        <textarea
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="Motivo de rechazo (opcional, se enviará al usuario)..."
          rows={3}
          className="mt-4 w-full resize-none rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 py-2 text-sm text-[var(--c-text)] placeholder-[var(--c-text-subtle)] focus:border-[var(--c-primary)] focus:outline-none"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={onCancel}
            disabled={loading}
            className="rounded-[var(--radius-sm)] border border-[var(--c-border)] px-4 py-2 text-sm text-[var(--c-text-muted)] transition-colors hover:bg-[var(--c-bg-raised)] disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            onClick={() => onConfirm(motivo)}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--c-danger)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {loading
              ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              : <XIcon size={13} />}
            Confirmar rechazo
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Detail panel ───────────────────────────────────────────────── */

interface DetailPanelProps {
  ticket: TicketAdmin;
  isSuper: boolean;
  onAction: () => void;
}

function DetailPanel({ ticket, isSuper, onAction }: DetailPanelProps) {
  const [acting, setActing] = useState(false);
  const [rechazando, setRechazando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canAct = ['abierto', 'leido', 'en_curso'].includes(ticket.estado) && !ticket.accion_ejecutada;

  const handleAprobar = async () => {
    setActing(true);
    setError(null);
    try {
      if (isSuper) {
        await aprobarSolicitudSuper(ticket.id);
      } else {
        await aprobarSolicitudUni(ticket.id);
      }
      onAction();
    } catch (e: any) {
      setError(e.message ?? 'Error al aprobar');
    } finally {
      setActing(false);
    }
  };

  const handleRechazar = async (motivo: string) => {
    setActing(true);
    setError(null);
    try {
      if (isSuper) {
        await rechazarSolicitudSuper(ticket.id, motivo);
      } else {
        await rechazarSolicitudUni(ticket.id, motivo);
      }
      setRechazando(false);
      onAction();
    } catch (e: any) {
      setError(e.message ?? 'Error al rechazar');
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-5">
      {/* User header */}
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]">
          <ClipboardIcon size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-[var(--c-text)]">{ticket.nombre_usuario ?? '—'}</p>
          <p className="truncate text-xs text-[var(--c-text-subtle)]">{ticket.email_usuario}</p>
        </div>
      </div>

      {/* Badges */}
      <div className="flex flex-wrap gap-2">
        <TipoBadge tipo={ticket.tipo_solicitud} />
        <EstadoBadge estado={ticket.estado} />
        {ticket.accion_ejecutada && (
          <span className="inline-flex rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-600">
            ✓ Ejecutado
          </span>
        )}
        {isSuper && (
          <span className="inline-flex rounded-full bg-[var(--c-primary-soft)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--c-primary)]">
            Escalado
          </span>
        )}
      </div>

      {/* Info grid */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] p-4 text-xs">
        <div>
          <p className="text-[var(--c-text-subtle)]">Rol</p>
          <p className="mt-0.5 font-semibold text-[var(--c-text)]">{ticket.rol_usuario ?? '—'}</p>
        </div>
        <div>
          <p className="text-[var(--c-text-subtle)]">Prioridad</p>
          <p className="mt-0.5 font-semibold capitalize text-[var(--c-text)]">{ticket.prioridad}</p>
        </div>
        <div>
          <p className="text-[var(--c-text-subtle)]">Creado</p>
          <p className="mt-0.5 font-semibold text-[var(--c-text)]">{relativeTime(ticket.created_at)}</p>
        </div>
        <div>
          <p className="text-[var(--c-text-subtle)]">Actualizado</p>
          <p className="mt-0.5 font-semibold text-[var(--c-text)]">{relativeTime(ticket.updated_at)}</p>
        </div>
      </div>

      {/* Descripción / motivo */}
      {ticket.descripcion && (
        <div className="rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-4">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[var(--c-text-subtle)]">
            Motivo del usuario
          </p>
          <p className="text-sm leading-relaxed text-[var(--c-text)]">{ticket.descripcion}</p>
        </div>
      )}

      {/* Respuesta admin previa */}
      {ticket.respuesta_admin && (
        <div className="rounded-[var(--radius-md)] border border-[var(--c-primary)]/25 bg-[var(--c-primary-soft)] p-4">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[var(--c-primary)]">
            Respuesta del admin
          </p>
          <p className="text-sm leading-relaxed text-[var(--c-text)]">{ticket.respuesta_admin}</p>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--c-danger)]/20 bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">
          <AlertTriangleIcon size={13} /> {error}
        </div>
      )}

      {/* Actions */}
      {canAct && (
        <div className="mt-auto flex gap-2 pt-2">
          <button
            onClick={handleAprobar}
            disabled={acting}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--c-success)] py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {acting && !rechazando
              ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              : <CheckIcon size={14} />}
            {isSuper ? 'Aprobar y ejecutar' : 'Aprobar → escalar'}
          </button>
          <button
            onClick={() => setRechazando(true)}
            disabled={acting}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--c-danger)]/30 bg-[var(--c-danger-soft)] py-2.5 text-sm font-semibold text-[var(--c-danger)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <XIcon size={14} /> Rechazar
          </button>
        </div>
      )}

      {!canAct && (
        <div className="mt-auto rounded-[var(--radius-sm)] bg-[var(--c-bg-raised)] px-3 py-2.5 text-center text-xs text-[var(--c-text-subtle)]">
          {ticket.accion_ejecutada ? '✓ Acción ya ejecutada.' : 'Esta solicitud ya fue procesada.'}
        </div>
      )}

      {rechazando && (
        <RechazarModal
          ticket={ticket}
          loading={acting}
          onConfirm={handleRechazar}
          onCancel={() => setRechazando(false)}
        />
      )}
    </div>
  );
}

/* ─── Ticket row (tabla) ─────────────────────────────────────────── */

function TicketRow({
  ticket,
  selected,
  onClick,
}: {
  ticket: TicketAdmin;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <tr
      onClick={onClick}
      className={[
        'cursor-pointer transition-colors',
        selected
          ? 'border-l-[3px] border-[var(--c-primary)] bg-[var(--c-primary-soft)]'
          : 'border-l-[3px] border-transparent hover:bg-[var(--c-bg-raised)]',
      ].join(' ')}
    >
      <td className="px-4 py-3">
        <p className="font-medium text-[var(--c-text)]">{ticket.nombre_usuario ?? '—'}</p>
        <p className="text-[10px] text-[var(--c-text-subtle)]">{ticket.email_usuario}</p>
      </td>
      <td className="px-4 py-3"><TipoBadge tipo={ticket.tipo_solicitud} /></td>
      <td className="px-4 py-3 text-xs text-[var(--c-text-muted)]">{ticket.rol_usuario ?? '—'}</td>
      <td className="px-4 py-3 text-xs text-[var(--c-text-subtle)]">{relativeTime(ticket.created_at)}</td>
      <td className="px-4 py-3"><EstadoBadge estado={ticket.estado} /></td>
    </tr>
  );
}

/* ─── Shared list+detail layout ──────────────────────────────────── */

function SolicitudesLayout({
  title,
  subtitle,
  accentClass,
  tickets,
  loading,
  pendingCount,
  pendingMsg,
  isSuper,
  onRefresh,
  colHeaders,
}: {
  title: string;
  subtitle: string;
  accentClass: string;
  tickets: TicketAdmin[];
  loading: boolean;
  pendingCount: number;
  pendingMsg: string;
  isSuper: boolean;
  onRefresh: () => void;
  colHeaders: string[];
}) {
  const [selected, setSelected] = useState<TicketAdmin | null>(null);

  const handleAction = () => {
    setSelected(null);
    onRefresh();
  };

  return (
    <div className="flex h-full overflow-hidden">

      {/* ── List panel ── */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden border-r border-[var(--c-border)]">
        {/* List header */}
        <div className="shrink-0 border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-bold text-[var(--c-text)]">{title}</h1>
              <p className="mt-0.5 text-xs text-[var(--c-text-muted)]">{subtitle}</p>
            </div>
            <button
              onClick={onRefresh}
              className="flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-3 py-1.5 text-xs font-medium text-[var(--c-text-muted)] transition-all hover:border-[var(--c-primary)] hover:text-[var(--c-primary)]"
            >
              <RefreshIcon size={12} /> Actualizar
            </button>
          </div>

          {pendingCount > 0 && (
            <div className={`mt-3 flex items-center gap-2 rounded-[var(--radius-sm)] border px-3 py-2 text-xs ${accentClass}`}>
              <AlertTriangleIcon size={13} />
              <span>
                <strong>{pendingCount}</strong> {pendingMsg}
              </span>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto">
          {loading ? <PageSpinner /> : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10">
                <tr
                  className="text-left text-[10px] font-bold uppercase tracking-widest"
                  style={{ background: '#1a2535', color: '#94a3b8' }}
                >
                  {colHeaders.map((h) => (
                    <th key={h} className="px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--c-border)] bg-[var(--c-bg-soft)]">
                {tickets.length === 0 && (
                  <tr>
                    <td colSpan={colHeaders.length} className="py-14 text-center text-sm text-[var(--c-text-subtle)]">
                      <div className="flex flex-col items-center gap-2">
                        <ClipboardIcon size={28} className="opacity-30" />
                        {isSuper ? 'Sin solicitudes escaladas.' : 'Sin solicitudes pendientes.'}
                      </div>
                    </td>
                  </tr>
                )}
                {tickets.map((t) => (
                  <TicketRow
                    key={t.id}
                    ticket={t}
                    selected={selected?.id === t.id}
                    onClick={() => setSelected(t)}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* ── Detail panel ── */}
      <div className="w-80 shrink-0 bg-[var(--c-bg-soft)]">
        {selected ? (
          <DetailPanel
            key={selected.id}
            ticket={selected}
            isSuper={isSuper}
            onAction={handleAction}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]">
              <ClipboardIcon size={22} />
            </div>
            <p className="text-sm font-medium text-[var(--c-text-muted)]">Selecciona una solicitud</p>
            <p className="text-xs text-[var(--c-text-subtle)]">
              {isSuper
                ? 'Revisa y ejecuta la acción final.'
                : 'Ver el detalle y actuar sobre ella.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Uni Admin panel ────────────────────────────────────────────── */

function UniSolicitudesPanel() {
  const [tickets, setTickets] = useState<TicketAdmin[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getSolicitudesUni()
      .then(setTickets)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const pendingCount = tickets.filter((t) => ['abierto', 'leido'].includes(t.estado)).length;

  return (
    <SolicitudesLayout
      title="Solicitudes de Cuenta"
      subtitle="Primer nivel — revisión del Admin Universitario"
      accentClass="border-[var(--c-warning)]/25 bg-[var(--c-warning)]/8 text-[var(--c-warning)]"
      tickets={tickets}
      loading={loading}
      pendingCount={pendingCount}
      pendingMsg={`solicitud${pendingCount !== 1 ? 'es' : ''} pendiente${pendingCount !== 1 ? 's' : ''} de revisión`}
      isSuper={false}
      onRefresh={load}
      colHeaders={['Usuario', 'Tipo', 'Rol', 'Fecha', 'Estado']}
    />
  );
}

/* ─── Super Admin panel ──────────────────────────────────────────── */

function SuperSolicitudesPanel() {
  const [tickets, setTickets] = useState<TicketAdmin[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getSolicitudesSuper()
      .then(setTickets)
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const pendingCount = tickets.filter(
    (t) => ['abierto', 'leido', 'en_curso'].includes(t.estado) && !t.accion_ejecutada
  ).length;

  return (
    <SolicitudesLayout
      title="Solicitudes Escaladas"
      subtitle="Segundo nivel — acción final del Super Admin"
      accentClass="border-[var(--c-primary)]/25 bg-[var(--c-primary-soft)] text-[var(--c-primary)]"
      tickets={tickets}
      loading={loading}
      pendingCount={pendingCount}
      pendingMsg={`solicitud${pendingCount !== 1 ? 'es' : ''} esperando ejecución`}
      isSuper={true}
      onRefresh={load}
      colHeaders={['Usuario', 'Tipo', 'Rol', 'Escalado', 'Estado']}
    />
  );
}

/* ─── Main export ────────────────────────────────────────────────── */

export function AdminSolicitudesPage() {
  const { nivelAdmin } = useSession();
  const isSuper = nivelAdmin === 'general';

  return isSuper ? <SuperSolicitudesPanel /> : <UniSolicitudesPanel />;
}
