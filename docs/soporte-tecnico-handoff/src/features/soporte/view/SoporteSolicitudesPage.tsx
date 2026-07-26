import { useEffect, useState } from 'react';
import { getInboxSolicitudes, getAgentesSoporte, marcarLeido, reasignar, resolverSolicitud } from '../services/soporteService';
import type { TicketAdmin } from '../../admin-institucional/types';
import { SoporteChatPanel } from '../components/SoporteChatPanel';
import { Button } from '../../../shared/components/Button';
import { useSession } from '../../../app/providers/SessionProvider';

const TIPO_LABEL: Record<string, string> = {
  eliminacion: 'Eliminar cuenta',
  suspension: 'Suspender cuenta',
  reactivacion: 'Reactivar cuenta',
};

const ESTADO_CFG: Record<string, { label: string; cls: string }> = {
  no_leido: { label: 'No leído', cls: 'bg-[var(--c-danger-soft)] text-[var(--c-danger)]' },
  leido:    { label: 'Leído',    cls: 'bg-[var(--c-primary-soft)] text-[var(--c-primary)]' },
  resuelto: { label: 'Resuelto', cls: 'bg-[var(--c-success)]/15 text-[var(--c-success)]' },
};

function relTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return 'Ahora';
  if (m < 60) return `Hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `Hace ${h} h`;
  return `Hace ${Math.floor(h / 24)} d`;
}

function SolicitudRow({ s, active, onClick }: { s: TicketAdmin; active: boolean; onClick: () => void }) {
  const e = ESTADO_CFG[s.estado_soporte ?? 'no_leido'];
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
          {TIPO_LABEL[s.tipo_solicitud ?? ''] ?? s.asunto}
        </span>
        <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${e.cls}`}>{e.label}</span>
      </div>
      <div className="mt-1 truncate text-[11px] text-[var(--c-text-subtle)]">{s.nombre_usuario ?? '—'}</div>
      <div className="mt-0.5 text-[10px] text-[var(--c-text-subtle)]">{relTime(s.created_at)}</div>
    </button>
  );
}

function DetailPanel({ s, onChanged }: { s: TicketAdmin; onChanged: () => void }) {
  const { user } = useSession();
  const [agentes, setAgentes] = useState<{ id: string; nombre: string }[]>([]);
  const [reasignarA, setReasignarA] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { getAgentesSoporte().then(setAgentes).catch(() => {}); }, []);

  useEffect(() => {
    if (s.estado_soporte === 'no_leido') {
      marcarLeido(s.id).then(onChanged).catch((e) => setError(e.message));
    }
  }, [s.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const esAsignadoAMi = s.asignado_a === user?.id;
  const derivada = s.derivado_admin_uni;
  const cerrado = s.estado_soporte === 'resuelto';

  const handleDecision = async (decision: 'aprobar' | 'rechazar') => {
    setBusy(true); setError(null);
    try {
      await resolverSolicitud(s.id, decision);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo resolver');
    } finally {
      setBusy(false);
    }
  };

  const handleReasignar = async () => {
    if (!reasignarA) return;
    setBusy(true); setError(null);
    try {
      await reasignar(s.id, reasignarA);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo reasignar');
    } finally {
      setBusy(false);
    }
  };

  const e = ESTADO_CFG[s.estado_soporte ?? 'no_leido'];

  return (
    <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
      <div className="border-b border-[var(--c-border)] px-5 py-4" style={{ background: 'var(--c-primary-soft)' }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold leading-tight text-[var(--c-text)]">
              {TIPO_LABEL[s.tipo_solicitud ?? ''] ?? s.asunto}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--c-text-muted)]">
              {s.nombre_usuario}{s.email_usuario ? ` · ${s.email_usuario}` : ''}{s.rol_usuario ? ` · ${s.rol_usuario}` : ''}
            </p>
          </div>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${e.cls}`}>{e.label}</span>
        </div>
        {s.codigo_seguimiento && (
          <p className="mt-2 text-[11px] font-semibold text-[var(--c-primary)]">Código: {s.codigo_seguimiento}</p>
        )}
        {derivada && (
          <p className="mt-1 text-[11px] font-semibold text-[var(--c-warning)]">
            Derivada a Admin Universitario — a la espera de decisión final.
          </p>
        )}
      </div>

      <div className="space-y-4 p-5">
        {s.descripcion && (
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--c-text-subtle)]">Motivo</p>
            <div className="rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-4 py-3 text-sm leading-relaxed text-[var(--c-text)]">
              {s.descripcion}
            </div>
          </div>
        )}

        <div>
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--c-text-subtle)]">Chat con el usuario</p>
          <SoporteChatPanel conversacionId={s.conversacion_id ?? null} readOnly={cerrado || !esAsignadoAMi} />
          {!esAsignadoAMi && !cerrado && (
            <p className="mt-1 text-[11px] text-[var(--c-text-subtle)]">Solo el agente asignado puede responder este caso.</p>
          )}
        </div>

        {error && <p className="text-[11px] text-[var(--c-danger)]">{error}</p>}

        {!cerrado && !derivada && esAsignadoAMi && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--c-border)] pt-4">
            <Button size="sm" onClick={() => handleDecision('aprobar')} loading={busy}>Aprobar</Button>
            <Button size="sm" variant="danger" onClick={() => handleDecision('rechazar')} loading={busy}>Rechazar</Button>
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
          </div>
        )}
      </div>
    </div>
  );
}

export function SoporteSolicitudesPage() {
  const [solicitudes, setSolicitudes] = useState<TicketAdmin[]>([]);
  const [selected, setSelected] = useState<TicketAdmin | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const rows = await getInboxSolicitudes();
      setSolicitudes(rows);
      if (selected) setSelected(rows.find((r) => r.id === selected.id) ?? null);
    } catch {
      setSolicitudes([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="p-6">
      <div className="mb-6 border-b border-[var(--c-border)] pb-5">
        <h1 className="text-[1.6rem] font-bold tracking-tight text-[var(--c-text)]">Solicitudes de Cuenta</h1>
        <p className="mt-1 text-sm text-[var(--c-text-muted)]">Eliminar, suspender o reactivar cuenta</p>
      </div>

      <div className="flex items-start gap-5">
        <div className="w-72 shrink-0 overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
          <div className="max-h-[calc(100vh-260px)] overflow-y-auto p-2 space-y-0.5">
            {loading ? (
              <div className="flex h-32 items-center justify-center">
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
              </div>
            ) : solicitudes.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--c-text-subtle)]">Sin solicitudes pendientes.</p>
            ) : (
              solicitudes.map((s) => (
                <SolicitudRow key={s.id} s={s} active={selected?.id === s.id} onClick={() => setSelected(s)} />
              ))
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          {selected ? (
            <DetailPanel key={selected.id} s={selected} onChanged={load} />
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--c-border)] py-20 text-center">
              <p className="text-sm font-medium text-[var(--c-text-muted)]">Selecciona una solicitud</p>
              <p className="text-xs text-[var(--c-text-subtle)]">para ver el detalle y responder.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
