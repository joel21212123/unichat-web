import { useEffect, useState } from 'react';
import { AcademicLayout } from '../components/AcademicLayout';
import { SidePanelSearch, SectionHeading } from '../components/sidepanels/SidePanelSearch';
import { Avatar } from '../../../shared/components/Avatar';
import { PlusIcon, ClipboardIcon, AlertTriangleIcon, RefreshIcon } from '../../../shared/components/Icon';
import { relativeTime } from '../../../shared/utils/time';
import { useSession } from '../../../app/providers/SessionProvider';
import {
  crearTicketSolicitud, getMisTickets,
} from '../../admin-institucional/services/adminService';
import type { TicketAdmin, TipoSolicitud, TicketEstado } from '../../admin-institucional/types';

/* ─── Badge configs ──────────────────────────────────────────────── */

const TIPO_CFG: Record<TipoSolicitud, { label: string; cls: string }> = {
  eliminacion:  { label: 'Eliminación',  cls: 'bg-red-500/15 text-red-400' },
  suspension:   { label: 'Suspensión',   cls: 'bg-amber-500/15 text-amber-400' },
  reactivacion: { label: 'Reactivación', cls: 'bg-emerald-500/15 text-emerald-400' },
};

const ESTADO_CFG: Record<TicketEstado, { label: string; cls: string }> = {
  abierto:  { label: 'Pendiente',  cls: 'bg-[var(--c-warning)]/15 text-[var(--c-warning)]' },
  leido:    { label: 'Visto',      cls: 'bg-blue-500/15 text-blue-400' },
  en_curso: { label: 'En revisión', cls: 'bg-violet-500/15 text-violet-400' },
  resuelto: { label: 'Resuelto',   cls: 'bg-[var(--c-success)]/15 text-[var(--c-success)]' },
  cerrado:  { label: 'Cerrado',    cls: 'bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]' },
};

const TIPO_OPCIONES: { value: TipoSolicitud; label: string; desc: string }[] = [
  {
    value: 'eliminacion',
    label: 'Eliminar mi cuenta',
    desc: 'Solicita la eliminación permanente de tu cuenta y todos tus datos. Esta acción no se puede deshacer.',
  },
  {
    value: 'suspension',
    label: 'Suspender mi cuenta',
    desc: 'Solicita la suspensión temporal de tu cuenta. No podrás iniciar sesión mientras esté suspendida.',
  },
  {
    value: 'reactivacion',
    label: 'Reactivar mi cuenta',
    desc: 'Solicita la reactivación de una cuenta suspendida para poder volver a acceder al sistema.',
  },
];

/* ─── Sub-components ─────────────────────────────────────────────── */

function EstadoBadge({ estado }: { estado: TicketEstado }) {
  const cfg = ESTADO_CFG[estado] ?? { label: estado, cls: '' };
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

function TipoBadge({ tipo }: { tipo?: TipoSolicitud | null }) {
  if (!tipo) return null;
  const cfg = TIPO_CFG[tipo] ?? { label: tipo, cls: 'bg-gray-500/15 text-gray-400' };
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

/* ─── Nueva solicitud form ───────────────────────────────────────── */

interface NuevaSolicitudProps {
  onCreated: () => void;
  userId: string;
  displayName: string;
}

function NuevaSolicitudForm({ onCreated, userId, displayName }: NuevaSolicitudProps) {
  const [tipo, setTipo] = useState<TipoSolicitud>('eliminacion');
  const [motivo, setMotivo] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async () => {
    if (!motivo.trim()) { setError('Por favor describe el motivo de tu solicitud.'); return; }
    setLoading(true);
    setError(null);
    try {
      const { error: err } = await crearTicketSolicitud(userId, tipo, motivo.trim());
      if (err) throw new Error((err as any).message ?? 'Error al enviar');
      setSuccess(true);
      setMotivo('');
      setTimeout(() => {
        setSuccess(false);
        onCreated();
      }, 2000);
    } catch (e: any) {
      setError(e.message ?? 'Error al enviar la solicitud');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--c-success)]/15">
          <span className="text-2xl">✓</span>
        </div>
        <p className="font-semibold text-[var(--c-success)]">¡Solicitud enviada!</p>
        <p className="text-sm text-[var(--c-text-muted)]">
          Tu solicitud fue recibida y está siendo revisada por el administrador universitario.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-3.5">
        <div className="flex items-center gap-2">
          <ClipboardIcon size={17} />
          <div>
            <h1 className="text-base font-semibold">Nueva Solicitud de Cuenta</h1>
            <p className="text-xs text-[var(--c-text-subtle)]">Solicita cambios en el estado de tu cuenta</p>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto max-w-xl space-y-6">
          {/* User info */}
          <div className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-4">
            <Avatar name={displayName} size={36} />
            <div>
              <p className="text-sm font-semibold">{displayName}</p>
              <p className="text-xs text-[var(--c-text-subtle)]">Solicitante</p>
            </div>
          </div>

          {/* Tipo selector */}
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Tipo de solicitud
            </label>
            <div className="space-y-2">
              {TIPO_OPCIONES.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setTipo(opt.value)}
                  className={[
                    'w-full rounded-[var(--radius-md)] border p-4 text-left transition-all',
                    tipo === opt.value
                      ? 'border-[var(--c-primary)] bg-[var(--c-primary-soft)]'
                      : 'border-[var(--c-border)] bg-[var(--c-bg-soft)] hover:border-[var(--c-primary)]/40',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold">{opt.label}</p>
                    <TipoBadge tipo={opt.value} />
                  </div>
                  <p className="mt-1 text-xs text-[var(--c-text-muted)]">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Warning for eliminacion */}
          {tipo === 'eliminacion' && (
            <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-red-500/20 bg-red-500/8 px-4 py-3 text-sm text-red-400">
              <AlertTriangleIcon size={15} className="mt-0.5 shrink-0" />
              <p>
                <strong>Advertencia:</strong> La eliminación de cuenta es <strong>permanente e irreversible</strong>.
                Perderás acceso a todos tus cursos, mensajes y datos históricos.
              </p>
            </div>
          )}

          {/* Motivo */}
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Motivo de la solicitud <span className="text-[var(--c-danger)]">*</span>
            </label>
            <textarea
              value={motivo}
              onChange={(e) => { setMotivo(e.target.value.slice(0, 500)); setError(null); }}
              maxLength={500}
              rows={4}
              placeholder="Describe el motivo de tu solicitud con el mayor detalle posible..."
              className="w-full resize-none rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg)] px-4 py-3 text-sm text-[var(--c-text)] placeholder-[var(--c-text-subtle)] transition-colors focus:border-[var(--c-primary)] focus:outline-none"
            />
            <p className={[
              'mt-1 text-right text-[10px] transition-colors',
              motivo.length >= 480 ? 'text-[var(--c-danger)]' : 'text-[var(--c-text-subtle)]',
            ].join(' ')}>
              {motivo.length}/500
            </p>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">
              <AlertTriangleIcon size={13} /> {error}
            </div>
          )}

          <button
            onClick={handleSubmit}
            disabled={loading || !motivo.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--c-primary)] py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <ClipboardIcon size={15} />}
            Enviar solicitud
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Ticket detail view ─────────────────────────────────────────── */

function TicketDetail({ ticket }: { ticket: TicketAdmin }) {
  const tipo = ticket.tipo_solicitud;
  const cfg = tipo ? TIPO_CFG[tipo] : null;

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardIcon size={17} />
            <div>
              <h1 className="text-base font-semibold">{ticket.asunto}</h1>
              <p className="text-xs text-[var(--c-text-subtle)]">Creado {relativeTime(ticket.created_at)}</p>
            </div>
          </div>
          <EstadoBadge estado={ticket.estado} />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto max-w-xl space-y-5">
          {/* Type badge */}
          {cfg && (
            <div className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${cfg.cls}`}>
              {cfg.label}
            </div>
          )}

          {/* Motivo */}
          {ticket.descripcion && (
            <div className="rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-5">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                Tu motivo
              </p>
              <p className="text-sm text-[var(--c-text)]">{ticket.descripcion}</p>
            </div>
          )}

          {/* Timeline */}
          <div className="rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-5">
            <p className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Estado de la solicitud
            </p>
            <div className="space-y-3">
              <TimelineStep
                done
                label="Solicitud enviada"
                date={ticket.created_at}
              />
              <TimelineStep
                done={['leido', 'en_curso', 'resuelto', 'cerrado'].includes(ticket.estado)}
                label="Revisión del Admin Universitario"
                date={['leido', 'en_curso', 'resuelto', 'cerrado'].includes(ticket.estado) ? ticket.updated_at : null}
              />
              <TimelineStep
                done={['resuelto', 'cerrado'].includes(ticket.estado)}
                label="Resolución final"
                date={ticket.resuelto_at}
              />
            </div>
          </div>

          {/* Respuesta admin */}
          {ticket.respuesta_admin && (
            <div className="rounded-[var(--radius-md)] border border-[var(--c-primary)]/30 bg-[var(--c-primary)]/5 p-5">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-primary)]">
                Respuesta del administrador
              </p>
              <p className="text-sm text-[var(--c-text)]">{ticket.respuesta_admin}</p>
            </div>
          )}

          {/* Pending notice */}
          {['abierto', 'leido'].includes(ticket.estado) && (
            <div className="rounded-[var(--radius-sm)] bg-[var(--c-warning)]/10 border border-[var(--c-warning)]/20 px-4 py-3 text-xs text-[var(--c-warning)]">
              Tu solicitud está siendo revisada. Recibirás una respuesta a la brevedad.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TimelineStep({ done, label, date }: { done: boolean; label: string; date: string | null | undefined }) {
  return (
    <div className="flex items-center gap-3">
      <div className={[
        'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold',
        done
          ? 'border-[var(--c-success)] bg-[var(--c-success)]/15 text-[var(--c-success)]'
          : 'border-[var(--c-border)] bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]',
      ].join(' ')}>
        {done ? '✓' : '·'}
      </div>
      <div className="flex-1">
        <p className={`text-xs font-medium ${done ? 'text-[var(--c-text)]' : 'text-[var(--c-text-subtle)]'}`}>{label}</p>
        {done && date && <p className="text-[10px] text-[var(--c-text-subtle)]">{relativeTime(date)}</p>}
      </div>
    </div>
  );
}

/* ─── Main page ──────────────────────────────────────────────────── */

type View = 'nuevo' | string; // 'nuevo' or ticket.id

export function AdminPage() {
  const { user } = useSession();
  const [tickets, setTickets] = useState<TicketAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>('nuevo');
  const [q, setQ] = useState('');

  const displayName = (user?.user_metadata?.nombre as string | undefined) ?? user?.email ?? 'Usuario';

  const load = () => {
    if (!user?.id) return;
    setLoading(true);
    getMisTickets(user.id)
      .then(setTickets)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [user?.id]);

  const handleCreated = () => {
    load();
    setView('nuevo');
  };

  const filtered = tickets.filter((t) =>
    t.asunto.toLowerCase().includes(q.toLowerCase()),
  );

  const activeTicket = view !== 'nuevo' ? tickets.find((t) => t.id === view) ?? null : null;

  return (
    <AcademicLayout
      side={
        <div className="flex h-full flex-col">
          <SidePanelSearch value={q} onChange={setQ} placeholder="Buscar solicitud…" />
          <SectionHeading
            action={
              <button
                onClick={() => setView('nuevo')}
                className={`rounded-[var(--radius-sm)] p-1 transition-colors ${
                  view === 'nuevo'
                    ? 'text-[var(--c-primary)]'
                    : 'text-[var(--c-text-subtle)] hover:text-[var(--c-primary)]'
                }`}
                title="Nueva solicitud"
              >
                <PlusIcon size={14} />
              </button>
            }
          >
            Mis Solicitudes
          </SectionHeading>

          {/* Refresh button */}
          <div className="px-2 pb-1">
            <button
              onClick={load}
              className="flex w-full items-center gap-1.5 rounded-[var(--radius-sm)] px-2 py-1.5 text-xs text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]"
            >
              <RefreshIcon size={11} /> Actualizar
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-0.5 px-2 pb-3">
            {/* Nueva solicitud entry */}
            <button
              onClick={() => setView('nuevo')}
              className={[
                'flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left transition-colors',
                view === 'nuevo'
                  ? 'bg-[var(--c-primary-soft)] text-[var(--c-primary)]'
                  : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
              ].join(' ')}
            >
              <PlusIcon size={13} />
              <span className="text-xs font-medium">Nueva solicitud</span>
            </button>

            {loading ? (
              <div className="flex justify-center py-6">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
              </div>
            ) : filtered.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--c-text-subtle)]">Sin solicitudes</p>
            ) : (
              filtered.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setView(t.id)}
                  className={[
                    'w-full rounded-[var(--radius-sm)] p-2.5 text-left transition-colors',
                    view === t.id
                      ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
                      : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
                  ].join(' ')}
                >
                  <div className="mb-1 flex items-center justify-between gap-1">
                    {t.tipo_solicitud && (
                      <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${TIPO_CFG[t.tipo_solicitud]?.cls ?? ''}`}>
                        {TIPO_CFG[t.tipo_solicitud]?.label ?? t.tipo_solicitud}
                      </span>
                    )}
                    <EstadoBadge estado={t.estado} />
                  </div>
                  <p className="truncate text-xs font-medium">{t.asunto}</p>
                  <p className="mt-0.5 text-[10px] text-[var(--c-text-subtle)]">{relativeTime(t.created_at)}</p>
                </button>
              ))
            )}
          </div>
        </div>
      }
    >
      {view === 'nuevo' ? (
        <NuevaSolicitudForm
          userId={user?.id ?? ''}
          displayName={displayName}
          onCreated={handleCreated}
        />
      ) : activeTicket ? (
        <TicketDetail ticket={activeTicket} />
      ) : (
        <div className="flex flex-1 items-center justify-center text-sm text-[var(--c-text-subtle)]">
          Selecciona una solicitud para ver el detalle.
        </div>
      )}
    </AcademicLayout>
  );
}
