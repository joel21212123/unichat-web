import { useEffect, useState } from 'react';
import {
  getTickets, updateTicketEstado, updateTicketRespuesta, getTicketStats, marcarTicketLeido,
} from '../../admin-institucional/services/adminService';
import type { TicketAdmin, TicketEstado } from '../../admin-institucional/types';
import { Button } from '../../../shared/components/Button';
import { SendIcon } from '../../../shared/components/Icon';

// ── Helpers ───────────────────────────────────────────────────────────────────

function relTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1)  return 'Ahora';
  if (m < 60) return `Hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `Hace ${h} h`;
  return `Hace ${Math.floor(h / 24)} d`;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString('es-PE', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

// ── Badge configs ─────────────────────────────────────────────────────────────

const ESTADO_CFG: Record<TicketEstado, { label: string; cls: string }> = {
  abierto:  { label: 'Abierto',  cls: 'bg-[var(--c-bg-raised)] text-[var(--c-text-muted)]' },
  leido:    { label: 'Leído',    cls: 'bg-blue-500/10 text-blue-600' },
  en_curso: { label: 'En curso', cls: 'bg-[var(--c-primary-soft)] text-[var(--c-primary)]' },
  resuelto: { label: 'Resuelto', cls: 'bg-[var(--c-success)]/15 text-[var(--c-success)]' },
  cerrado:  { label: 'Cerrado',  cls: 'bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]' },
};

const PRIO_CFG: Record<string, { label: string; cls: string }> = {
  alta:  { label: 'Alta',  cls: 'bg-[var(--c-danger-soft)] text-[var(--c-danger)]' },
  media: { label: 'Media', cls: 'bg-[var(--c-warning)]/15 text-[var(--c-warning)]' },
  baja:  { label: 'Baja',  cls: 'bg-[var(--c-bg-raised)] text-[var(--c-text-muted)]' },
};

const CAT_LABEL: Record<string, string> = {
  tecnico: 'Técnico', academico: 'Académico',
  administrativo: 'Administrativo', general: 'General',
};

const FILTROS: { value: TicketEstado | 'todos'; label: string }[] = [
  { value: 'todos',    label: 'Todos' },
  { value: 'abierto',  label: 'Abiertos' },
  { value: 'leido',    label: 'Leídos' },
  { value: 'en_curso', label: 'En curso' },
  { value: 'resuelto', label: 'Resueltos' },
  { value: 'cerrado',  label: 'Cerrados' },
];

const ESTADOS_OPCIONES: TicketEstado[] = ['abierto', 'leido', 'en_curso', 'resuelto', 'cerrado'];

// ── TicketRow ─────────────────────────────────────────────────────────────────

function TicketRow({
  ticket, active, onClick,
}: { ticket: TicketAdmin; active: boolean; onClick: () => void }) {
  const e = ESTADO_CFG[ticket.estado];
  const p = PRIO_CFG[ticket.prioridad];
  return (
    <button
      onClick={onClick}
      className={[
        'w-full rounded-[var(--radius-sm)] px-3 py-2.5 text-left transition-all duration-150',
        active
          ? 'border-l-[3px] border-[var(--c-primary)] bg-[var(--c-primary-soft)] pl-2.5'
          : 'border-l-[3px] border-transparent hover:bg-[var(--c-bg-raised)]',
      ].join(' ')}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="truncate text-[13px] font-medium leading-tight text-[var(--c-text)]">
          {ticket.asunto}
        </span>
        <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${p.cls}`}>
          {p.label}
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="truncate text-[11px] text-[var(--c-text-subtle)]">
          {ticket.nombre_usuario ?? '—'}
        </span>
        <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${e.cls}`}>
          {e.label}
        </span>
      </div>
      <div className="mt-0.5 text-[10px] text-[var(--c-text-subtle)]">{relTime(ticket.created_at)}</div>
    </button>
  );
}

// ── DetailPanel ───────────────────────────────────────────────────────────────

function DetailPanel({ ticket, onSaved }: { ticket: TicketAdmin; onSaved: () => void }) {
  const [respuesta, setRespuesta] = useState(ticket.respuesta_admin ?? '');
  const [saving, setSaving] = useState(false);
  const [changingEstado, setChangingEstado] = useState(false);

  useEffect(() => {
    setRespuesta(ticket.respuesta_admin ?? '');
    if (ticket.estado === 'abierto') {
      marcarTicketLeido(ticket.id).then(onSaved);
    }
  }, [ticket.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleEstado = async (estado: TicketEstado) => {
    setChangingEstado(true);
    await updateTicketEstado(ticket.id, estado);
    setChangingEstado(false);
    onSaved();
  };

  const handleReply = async () => {
    if (!respuesta.trim()) return;
    setSaving(true);
    await updateTicketRespuesta(ticket.id, respuesta.trim());
    setSaving(false);
    onSaved();
  };

  const e = ESTADO_CFG[ticket.estado];
  const p = PRIO_CFG[ticket.prioridad];

  return (
    <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
      {/* Header */}
      <div className="border-b border-[var(--c-border)] px-5 py-4" style={{ background: '#1a2535' }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold leading-tight text-white">{ticket.asunto}</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {ticket.nombre_usuario}
              {ticket.email_usuario ? ` · ${ticket.email_usuario}` : ''}
              {ticket.rol_usuario ? ` · ${ticket.rol_usuario}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${e.cls}`}>{e.label}</span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${p.cls}`}>{p.label}</span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
              {CAT_LABEL[ticket.categoria] ?? ticket.categoria}
            </span>
          </div>
        </div>
        <p className="mt-1.5 text-[10px] text-slate-400">
          Creado: {fmtDate(ticket.created_at)}
          {ticket.resuelto_at ? ` · Resuelto: ${fmtDate(ticket.resuelto_at)}` : ''}
        </p>
      </div>

      {/* Body */}
      <div className="p-5 space-y-5">

        {/* Descripción */}
        {ticket.descripcion && (
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Descripción del usuario
            </p>
            <div className="rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-4 py-3 text-sm leading-relaxed text-[var(--c-text)]">
              {ticket.descripcion}
            </div>
          </div>
        )}

        {/* Respuesta actual */}
        {ticket.respuesta_admin && (
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--c-primary)]">
              Respuesta enviada
            </p>
            <div className="rounded-[var(--radius-sm)] border border-[var(--c-primary)]/20 bg-[var(--c-primary-soft)] px-4 py-3 text-sm leading-relaxed text-[var(--c-text)]">
              {ticket.respuesta_admin}
            </div>
          </div>
        )}

        {/* Reply */}
        <div>
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--c-text-subtle)]">
            {ticket.respuesta_admin ? 'Actualizar respuesta' : 'Responder al usuario'}
          </p>
          <textarea
            rows={4}
            value={respuesta}
            onChange={(e) => setRespuesta(e.target.value)}
            placeholder="Escribe una respuesta…"
            className="w-full resize-none rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 py-2 text-sm text-[var(--c-text)] focus:border-[var(--c-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--c-primary-glow)]"
          />
          <div className="mt-2 flex justify-end">
            <Button size="sm" leading={<SendIcon size={13} />} loading={saving} onClick={handleReply}>
              Guardar respuesta
            </Button>
          </div>
        </div>

        {/* Estado */}
        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[var(--c-text-subtle)]">
            Cambiar estado
          </p>
          <div className="flex flex-wrap gap-2">
            {ESTADOS_OPCIONES.map((est) => {
              const cfg = ESTADO_CFG[est];
              const isActive = ticket.estado === est;
              return (
                <button
                  key={est}
                  disabled={isActive || changingEstado}
                  onClick={() => handleEstado(est)}
                  className={[
                    'rounded-full px-3 py-1 text-xs font-semibold uppercase transition-all',
                    isActive
                      ? `${cfg.cls} ring-2 ring-[var(--c-primary)] ring-offset-1`
                      : `${cfg.cls} opacity-60 hover:opacity-100`,
                    changingEstado ? 'cursor-not-allowed' : '',
                  ].join(' ')}
                >
                  {cfg.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── PageSpinner ───────────────────────────────────────────────────────────────

function PageSpinner() {
  return (
    <div className="flex h-48 items-center justify-center">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export function AdminTicketsPage() {
  const [tickets, setTickets] = useState<TicketAdmin[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [filtro, setFiltro] = useState<TicketEstado | 'todos'>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [selected, setSelected] = useState<TicketAdmin | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [ts, st] = await Promise.all([getTickets(filtro), getTicketStats()]);
      setTickets(ts);
      setStats(st);
      if (selected) {
        const refreshed = ts.find((t) => t.id === selected.id);
        setSelected(refreshed ?? ts[0] ?? null);
      } else {
        setSelected(ts[0] ?? null);
      }
    } catch {
      setTickets([]); setStats({}); setSelected(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filtro]); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = busqueda.trim()
    ? tickets.filter((t) =>
        (t.asunto + (t.nombre_usuario ?? '') + (t.descripcion ?? ''))
          .toLowerCase()
          .includes(busqueda.toLowerCase()),
      )
    : tickets;

  return (
    <div className="p-6">

      {/* ── Header ── */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-[var(--c-border)] pb-5">
        <div>
          <h1 className="text-[1.6rem] font-bold tracking-tight text-[var(--c-text)]">
            Tickets de Soporte
          </h1>
          <p className="mt-1 text-sm text-[var(--c-text-muted)]">
            Solicitudes enviadas por alumnos y docentes
          </p>
        </div>

        {/* Stat pills */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { k: 'abierto',  label: 'Abiertos',  cls: 'bg-[var(--c-bg-raised)] text-[var(--c-text-muted)]' },
            { k: 'en_curso', label: 'En curso',  cls: 'bg-[var(--c-primary-soft)] text-[var(--c-primary)]' },
            { k: 'resuelto', label: 'Resueltos', cls: 'bg-[var(--c-success)]/15 text-[var(--c-success)]' },
          ].map(({ k, label, cls }) => (
            <span
              key={k}
              className={`flex items-center gap-1.5 rounded-full border border-[var(--c-border)] px-3 py-1 text-xs font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${cls}`}
            >
              <span className="font-bold">{stats[k] ?? 0}</span>
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* ── Body: list + detail ── */}
      <div className="flex gap-5 items-start">

        {/* LEFT — ticket list panel */}
        <div className="w-72 shrink-0 overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-[0_1px_4px_rgba(0,0,0,0.06)]">

          {/* Search */}
          <div className="border-b border-[var(--c-border)] p-3">
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar ticket…"
              className="h-8 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-xs transition-colors focus:border-[var(--c-primary)] focus:outline-none"
            />
          </div>

          {/* Filter tabs */}
          <div className="flex flex-wrap gap-1 border-b border-[var(--c-border)] px-2 py-2">
            {FILTROS.map((f) => (
              <button
                key={f.value}
                onClick={() => setFiltro(f.value)}
                className={[
                  'rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase transition-all',
                  filtro === f.value
                    ? 'bg-[var(--c-primary)] text-white shadow-[0_2px_4px_rgba(0,0,0,0.12)]'
                    : 'text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)]',
                ].join(' ')}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Ticket list */}
          <div className="max-h-[calc(100vh-300px)] overflow-y-auto p-2 space-y-0.5">
            {loading ? (
              <PageSpinner />
            ) : visible.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--c-text-subtle)]">Sin tickets.</p>
            ) : (
              visible.map((t) => (
                <TicketRow
                  key={t.id}
                  ticket={t}
                  active={selected?.id === t.id}
                  onClick={() => setSelected(t)}
                />
              ))
            )}
          </div>
        </div>

        {/* RIGHT — detail panel */}
        <div className="flex-1 min-w-0">
          {selected ? (
            <DetailPanel key={selected.id} ticket={selected} onSaved={load} />
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-md)] border border-[var(--c-border)] py-20 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]">
                <SendIcon size={20} />
              </div>
              <p className="text-sm font-medium text-[var(--c-text-muted)]">Selecciona un ticket</p>
              <p className="text-xs text-[var(--c-text-subtle)]">para ver los detalles y responder.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
