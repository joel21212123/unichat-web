import { useEffect, useState } from 'react';
import { getInboxTickets, getAgentesSoporte, marcarLeido, reasignar, cerrarTicket } from '../services/soporteService';
import type { TicketAdmin } from '../../admin-institucional/types';
import { SoporteChatPanel } from '../components/SoporteChatPanel';
import { Button } from '../../../shared/components/Button';
import { useSession } from '../../../app/providers/SessionProvider';

function relTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return 'Ahora';
  if (m < 60) return `Hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `Hace ${h} h`;
  return `Hace ${Math.floor(h / 24)} d`;
}

const ESTADO_CFG: Record<string, { label: string; cls: string }> = {
  no_leido: { label: 'No leído', cls: 'bg-[var(--c-danger-soft)] text-[var(--c-danger)]' },
  leido:    { label: 'Leído',    cls: 'bg-[var(--c-primary-soft)] text-[var(--c-primary)]' },
  resuelto: { label: 'Resuelto', cls: 'bg-[var(--c-success)]/15 text-[var(--c-success)]' },
};

const PRIO_CFG: Record<string, { label: string; cls: string }> = {
  alta:  { label: 'Alta',  cls: 'bg-[var(--c-danger-soft)] text-[var(--c-danger)]' },
  media: { label: 'Media', cls: 'bg-[var(--c-warning)]/15 text-[var(--c-warning)]' },
  baja:  { label: 'Baja',  cls: 'bg-[var(--c-bg-raised)] text-[var(--c-text-muted)]' },
};

const FILTROS = [
  { value: 'todos', label: 'Todos' },
  { value: 'no_leido', label: 'No leídos' },
  { value: 'leido', label: 'Leídos' },
] as const;

function TicketRow({ ticket, active, onClick }: { ticket: TicketAdmin; active: boolean; onClick: () => void }) {
  const e = ESTADO_CFG[ticket.estado_soporte ?? 'no_leido'];
  const p = PRIO_CFG[ticket.prioridad] ?? PRIO_CFG.media;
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
        <span className="truncate text-[13px] font-medium leading-tight text-[var(--c-text)]">{ticket.asunto}</span>
        <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${p.cls}`}>{p.label}</span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="truncate text-[11px] text-[var(--c-text-subtle)]">{ticket.nombre_usuario ?? '—'}</span>
        <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${e.cls}`}>{e.label}</span>
      </div>
      <div className="mt-0.5 text-[10px] text-[var(--c-text-subtle)]">{relTime(ticket.created_at)}</div>
    </button>
  );
}

function DetailPanel({ ticket, onChanged }: { ticket: TicketAdmin; onChanged: () => void }) {
  const { user } = useSession();
  const [agentes, setAgentes] = useState<{ id: string; nombre: string }[]>([]);
  const [reasignarA, setReasignarA] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { getAgentesSoporte().then(setAgentes).catch(() => {}); }, []);

  useEffect(() => {
    if (ticket.estado_soporte === 'no_leido') {
      marcarLeido(ticket.id).then(onChanged).catch((e) => setError(e.message));
    }
  }, [ticket.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const esAsignadoAMi = ticket.asignado_a === user?.id;
  const cerrado = ticket.estado_soporte === 'resuelto';

  const handleReasignar = async () => {
    if (!reasignarA) return;
    setBusy(true); setError(null);
    try {
      await reasignar(ticket.id, reasignarA);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo reasignar');
    } finally {
      setBusy(false);
    }
  };

  const handleCerrar = async () => {
    setBusy(true); setError(null);
    try {
      await cerrarTicket(ticket.id);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cerrar el caso');
    } finally {
      setBusy(false);
    }
  };

  const e = ESTADO_CFG[ticket.estado_soporte ?? 'no_leido'];

  return (
    <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
      <div className="border-b border-[var(--c-border)] px-5 py-4" style={{ background: 'var(--c-primary-soft)' }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold leading-tight text-[var(--c-text)]">{ticket.asunto}</h2>
            <p className="mt-0.5 text-xs text-[var(--c-text-muted)]">
              {ticket.nombre_usuario}
              {ticket.email_usuario ? ` · ${ticket.email_usuario}` : ''}
              {ticket.rol_usuario ? ` · ${ticket.rol_usuario}` : ''}
            </p>
          </div>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${e.cls}`}>{e.label}</span>
        </div>
        {ticket.codigo_seguimiento && (
          <p className="mt-2 text-[11px] font-semibold text-[var(--c-primary)]">Código: {ticket.codigo_seguimiento}</p>
        )}
      </div>

      <div className="space-y-4 p-5">
        {ticket.descripcion && (
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--c-text-subtle)]">Descripción</p>
            <div className="rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-4 py-3 text-sm leading-relaxed text-[var(--c-text)]">
              {ticket.descripcion}
            </div>
          </div>
        )}

        <div>
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--c-text-subtle)]">Chat con el usuario</p>
          <SoporteChatPanel conversacionId={ticket.conversacion_id ?? null} readOnly={cerrado || !esAsignadoAMi} />
          {!esAsignadoAMi && !cerrado && (
            <p className="mt-1 text-[11px] text-[var(--c-text-subtle)]">Solo el agente asignado puede responder este caso.</p>
          )}
        </div>

        {error && <p className="text-[11px] text-[var(--c-danger)]">{error}</p>}

        {!cerrado && esAsignadoAMi && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--c-border)] pt-4">
            <select
              value={reasignarA}
              onChange={(e2) => setReasignarA(e2.target.value)}
              className="h-8 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-2 text-xs"
            >
              <option value="">Reasignar a…</option>
              {agentes.filter((a) => a.id !== user?.id).map((a) => (
                <option key={a.id} value={a.id}>{a.nombre}</option>
              ))}
            </select>
            <Button size="sm" variant="subtle" disabled={!reasignarA || busy} onClick={handleReasignar}>Reasignar</Button>
            <Button size="sm" variant="danger" loading={busy} onClick={handleCerrar}>Cerrar caso</Button>
          </div>
        )}
      </div>
    </div>
  );
}

export function SoporteTicketsPage() {
  const [tickets, setTickets] = useState<TicketAdmin[]>([]);
  const [filtro, setFiltro] = useState<'todos' | 'no_leido' | 'leido'>('todos');
  const [selected, setSelected] = useState<TicketAdmin | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const ts = await getInboxTickets();
      setTickets(ts);
      if (selected) {
        const refreshed = ts.find((t) => t.id === selected.id);
        setSelected(refreshed ?? null);
      }
    } catch {
      setTickets([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const visible = filtro === 'todos' ? tickets : tickets.filter((t) => t.estado_soporte === filtro);

  return (
    <div className="p-6">
      <div className="mb-6 border-b border-[var(--c-border)] pb-5">
        <h1 className="text-[1.6rem] font-bold tracking-tight text-[var(--c-text)]">Tickets de Soporte</h1>
        <p className="mt-1 text-sm text-[var(--c-text-muted)]">Bandeja de tickets técnicos enviados por alumnos y docentes</p>
      </div>

      <div className="flex items-start gap-5">
        <div className="w-72 shrink-0 overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
          <div className="flex flex-wrap gap-1 border-b border-[var(--c-border)] px-2 py-2">
            {FILTROS.map((f) => (
              <button
                key={f.value}
                onClick={() => setFiltro(f.value)}
                className={[
                  'rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase transition-all',
                  filtro === f.value
                    ? 'bg-[var(--c-primary)] text-white'
                    : 'text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)]',
                ].join(' ')}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="max-h-[calc(100vh-260px)] overflow-y-auto p-2 space-y-0.5">
            {loading ? (
              <div className="flex h-32 items-center justify-center">
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
              </div>
            ) : visible.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--c-text-subtle)]">Sin tickets pendientes.</p>
            ) : (
              visible.map((t) => (
                <TicketRow key={t.id} ticket={t} active={selected?.id === t.id} onClick={() => setSelected(t)} />
              ))
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          {selected ? (
            <DetailPanel key={selected.id} ticket={selected} onChanged={load} />
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--c-border)] py-20 text-center">
              <p className="text-sm font-medium text-[var(--c-text-muted)]">Selecciona un ticket</p>
              <p className="text-xs text-[var(--c-text-subtle)]">para ver el detalle y responder.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
