import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSoporteStats } from '../services/soporteService';
import { ClipboardIcon, AlertTriangleIcon, CheckIcon, BellIcon } from '../../../shared/components/Icon';

function StatCard({
  label, value, icon: Icon, accent, onClick,
}: {
  label: string;
  value: number | string;
  icon: React.FC<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  accent: string;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="relative overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-6 text-left shadow-[0_1px_4px_rgba(0,0,0,0.06)] transition-shadow hover:shadow-[0_4px_12px_rgba(0,0,0,0.1)]"
    >
      <div className="mb-4 flex items-start justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">{label}</span>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accent}`}>
          <Icon size={16} />
        </span>
      </div>
      <p className="text-[2.6rem] font-bold leading-none tracking-tight text-[var(--c-text)]">{value}</p>
    </button>
  );
}

export function SoporteDashboardPage() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ noLeido: 0, leido: 0, resueltoHoy: 0, total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSoporteStats().then(setStats).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6">
      <div className="mb-6 border-b border-[var(--c-border)] pb-5">
        <h1 className="text-[1.6rem] font-bold tracking-tight text-[var(--c-text)]">Panel de Soporte Técnico</h1>
        <p className="mt-1 text-sm text-[var(--c-text-muted)]">Resumen de tickets y solicitudes</p>
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="No leídos"
            value={stats.noLeido}
            icon={BellIcon}
            accent="bg-[var(--c-danger-soft)] text-[var(--c-danger)]"
            onClick={() => navigate('/soporte-panel/tickets')}
          />
          <StatCard
            label="En atención"
            value={stats.leido}
            icon={ClipboardIcon}
            accent="bg-[var(--c-primary-soft)] text-[var(--c-primary)]"
            onClick={() => navigate('/soporte-panel/tickets')}
          />
          <StatCard
            label="Resueltos hoy"
            value={stats.resueltoHoy}
            icon={CheckIcon}
            accent="bg-[var(--c-success)]/15 text-[var(--c-success)]"
            onClick={() => navigate('/soporte-panel/historial')}
          />
          <StatCard
            label="Solicitudes"
            value={stats.total ? stats.noLeido + stats.leido : 0}
            icon={AlertTriangleIcon}
            accent="bg-[var(--c-warning)]/15 text-[var(--c-warning)]"
            onClick={() => navigate('/soporte-panel/solicitudes')}
          />
        </div>
      )}
    </div>
  );
}
