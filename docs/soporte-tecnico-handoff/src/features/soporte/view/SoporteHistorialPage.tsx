import { useEffect, useState } from 'react';
import { getHistorial } from '../services/soporteService';
import type { TicketAdmin } from '../../admin-institucional/types';

const TIPO_LABEL: Record<string, string> = {
  eliminacion: 'Eliminar cuenta',
  suspension: 'Suspender cuenta',
  reactivacion: 'Reactivar cuenta',
};

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function SoporteHistorialPage() {
  const [rows, setRows] = useState<TicketAdmin[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getHistorial().then(setRows).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6">
      <div className="mb-6 border-b border-[var(--c-border)] pb-5">
        <h1 className="text-[1.6rem] font-bold tracking-tight text-[var(--c-text)]">Historial</h1>
        <p className="mt-1 text-sm text-[var(--c-text-muted)]">Tickets y solicitudes resueltos</p>
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
        </div>
      ) : rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--c-text-subtle)]">Aún no hay casos resueltos.</p>
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)]">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--c-border)] bg-[var(--c-bg-raised)] text-[10px] font-bold uppercase tracking-wider text-[var(--c-text-subtle)]">
                <th className="px-4 py-2.5">Asunto</th>
                <th className="px-4 py-2.5">Usuario</th>
                <th className="px-4 py-2.5">Código</th>
                <th className="px-4 py-2.5">Resuelto</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-[var(--c-border)] last:border-0 hover:bg-[var(--c-bg-raised)]">
                  <td className="px-4 py-3 font-medium text-[var(--c-text)]">
                    {r.tipo_solicitud ? TIPO_LABEL[r.tipo_solicitud] ?? r.asunto : r.asunto}
                  </td>
                  <td className="px-4 py-3 text-[var(--c-text-muted)]">{r.nombre_usuario ?? '—'}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[var(--c-text-subtle)]">{r.codigo_seguimiento ?? '—'}</td>
                  <td className="px-4 py-3 text-[var(--c-text-subtle)]">{r.resuelto_at ? fmtDate(r.resuelto_at) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
