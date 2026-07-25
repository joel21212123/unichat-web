import { useEffect, useState } from 'react';
import {
  getDashboardMetrics,
  getDashboardAlerts,
  getLatestDeletionRequests,
} from '../../admin-institucional/services/adminService';
import type { DashboardMetrics } from '../../admin-institucional/types';
import {
  UsersIcon, ChatIcon, AlertTriangleIcon, LayersIcon,
  ShieldIcon, RefreshIcon,
} from '../../../shared/components/Icon';
import { relativeTime } from '../../../shared/utils/time';
import { useNavigate } from 'react-router-dom';
import { useSession } from '../../../app/providers/SessionProvider';

type DeletionRow = {
  usuario_id: string;
  estado: string;
  solicitado_at: string;
  motivo: string | null;
  identity_usuario_base: { nombre: string; rol: string } | null;
};

function StatCard({
  label, value, icon: Icon, accent, isCritical,
}: {
  label: string;
  value: number | string;
  icon: React.FC<any>;
  accent: string;
  isCritical?: boolean;
}) {
  return (
    <div
      className={[
        'relative overflow-hidden rounded-[var(--radius-md)] border bg-[var(--c-bg-soft)] p-6',
        'shadow-[0_1px_4px_rgba(0,0,0,0.06)] transition-shadow duration-200 hover:shadow-[0_4px_12px_rgba(0,0,0,0.1)]',
        isCritical
          ? 'border-[var(--c-border)] border-l-4 border-l-[var(--c-danger)] pl-5'
          : 'border-[var(--c-border)]',
      ].join(' ')}
    >
      {/* Decorative corner circle */}
      {!isCritical && (
        <div
          className="pointer-events-none absolute -right-5 -top-5 h-20 w-20 rounded-full opacity-[0.07]"
          style={{ background: 'var(--c-primary)' }}
        />
      )}

      <div className="relative flex items-start justify-between mb-4">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
          {label}
        </span>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accent}`}>
          <Icon size={16} />
        </span>
      </div>

      <p className="relative text-[2.6rem] font-bold leading-none tracking-tight text-[var(--c-text)]">
        {typeof value === 'number' ? value.toLocaleString() : value}
      </p>
    </div>
  );
}

function SectionCard({ title, children, action }: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-[0_1px_4px_rgba(0,0,0,0.05)] overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-3.5">
        <h3 className="text-[13px] font-semibold text-[var(--c-text)]">{title}</h3>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function PageSpinner() {
  return (
    <div className="flex h-full items-center justify-center">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
    </div>
  );
}

export function AdminDashboardPage() {
  const { nivelAdmin } = useSession();
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [alerts, setAlerts] = useState<string[]>([]);
  const [deletionRows, setDeletionRows] = useState<DeletionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const isSuper = nivelAdmin === 'general';

  const load = () => {
    setLoading(true);
    Promise.all([
      getDashboardMetrics().catch(() => ({ totalUsuarios: 0, totalGrupos: 0, mensajes24h: 0, solicitudesPendientes: 0 })),
      getDashboardAlerts().catch(() => [] as string[]),
      getLatestDeletionRequests(5).catch(() => []),
    ])
      .then(([m, a, r]) => {
        setMetrics(m);
        setAlerts(a as string[]);
        setDeletionRows(r as DeletionRow[]);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  if (loading) return <PageSpinner />;

  const ESTADO_BADGE: Record<string, string> = {
    Pendiente: 'bg-[var(--c-warning)]/15 text-[var(--c-warning)]',
    Aprobada:  'bg-[var(--c-success)]/15 text-[var(--c-success)]',
    Rechazada: 'bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]',
  };

  const quickAccess = isSuper
    ? [
        { label: 'Gestionar usuarios', to: '../usuarios', icon: UsersIcon },
        { label: 'Catálogo académico', to: '../academico', icon: LayersIcon },
        { label: 'Publicar anuncio', to: '../anuncios', icon: AlertTriangleIcon },
        { label: 'Ver auditoría', to: '../auditoria', icon: ShieldIcon },
      ]
    : [
        { label: 'Catálogo académico', to: '../academico', icon: LayersIcon },
        { label: 'Publicar anuncio', to: '../anuncios', icon: AlertTriangleIcon },
        { label: 'Revisar solicitudes', to: '../solicitudes', icon: ShieldIcon },
        { label: 'Soporte / tickets', to: '../tickets', icon: ChatIcon },
      ];

  return (
    <div className="min-h-full p-8">
      {/* ── Page header ── */}
      <div className="mb-8 flex items-end justify-between border-b border-[var(--c-border)] pb-5">
        <div>
          <h1 className="text-[1.6rem] font-bold tracking-tight text-[var(--c-text)]">Dashboard</h1>
          <p className="mt-1 text-sm text-[var(--c-text-muted)]">
            Resumen en tiempo real del sistema universitario
          </p>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-[var(--c-text-muted)] transition-all hover:border-[var(--c-primary)] hover:text-[var(--c-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
        >
          <RefreshIcon size={13} />
          Actualizar
        </button>
      </div>

      {/* ── Metric cards ── */}
      <div className="mb-8 grid grid-cols-2 gap-5 xl:grid-cols-4">
        <StatCard
          label="Usuarios activos"
          value={metrics?.totalUsuarios ?? 0}
          icon={UsersIcon}
          accent="bg-[var(--c-primary-soft)] text-[var(--c-primary)]"
        />
        <StatCard
          label="Grupos académicos"
          value={metrics?.totalGrupos ?? 0}
          icon={LayersIcon}
          accent="bg-[var(--c-success)]/12 text-[var(--c-success)]"
        />
        <StatCard
          label="Mensajes (24 h)"
          value={metrics?.mensajes24h ?? 0}
          icon={ChatIcon}
          accent="bg-[var(--c-secondary)]/10 text-[var(--c-secondary)]"
        />
        <StatCard
          label="Solicitudes pendientes"
          value={metrics?.solicitudesPendientes ?? 0}
          icon={AlertTriangleIcon}
          accent="bg-[var(--c-danger-soft)] text-[var(--c-danger)]"
          isCritical={(metrics?.solicitudesPendientes ?? 0) > 0}
        />
      </div>

      {/* ── Lower grid ── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Alerts */}
        <SectionCard title="Alertas del sistema">
          {alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--c-success)]/10">
                <ShieldIcon size={20} className="text-[var(--c-success)]" />
              </div>
              <p className="text-sm font-medium text-[var(--c-text-muted)]">Sin alertas activas</p>
              <p className="mt-0.5 text-xs text-[var(--c-text-subtle)]">Todos los sistemas operando con normalidad.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {alerts.map((a, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--c-danger)]/20 bg-[var(--c-danger-soft)] px-3 py-2.5 text-sm text-[var(--c-danger)]"
                >
                  <AlertTriangleIcon size={14} className="mt-0.5 shrink-0" />
                  {a}
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Recent deletion requests */}
        <SectionCard
          title="Últimas solicitudes de eliminación"
          action={
            <button
              onClick={() => navigate('../solicitudes')}
              className="text-[11px] font-semibold text-[var(--c-primary)] hover:underline"
            >
              Ver todas →
            </button>
          }
        >
          {deletionRows.length === 0 ? (
            <p className="text-sm text-[var(--c-text-subtle)]">Sin solicitudes recientes.</p>
          ) : (
            <ul className="divide-y divide-[var(--c-border)]">
              {deletionRows.map((r) => (
                <li key={r.usuario_id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-[13px] font-medium text-[var(--c-text)]">
                      {r.identity_usuario_base?.nombre ?? 'Usuario desconocido'}
                    </p>
                    <p className="text-[10px] text-[var(--c-text-subtle)]">
                      {r.identity_usuario_base?.rol} · {relativeTime(r.solicitado_at)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${ESTADO_BADGE[r.estado] ?? 'bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]'}`}
                  >
                    {r.estado}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        {/* Quick access */}
        <SectionCard title="Acceso rápido">
          <div className="grid grid-cols-2 gap-3">
            {quickAccess.map(({ label, to, icon: Icon }) => (
              <button
                key={to}
                onClick={() => navigate(to)}
                className="group flex flex-col items-center justify-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-3 py-5 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-muted)] transition-all duration-200 hover:border-[var(--c-primary)] hover:bg-[var(--c-primary-soft)] hover:text-[var(--c-primary)]"
              >
                <Icon size={22} className="transition-transform duration-200 group-hover:scale-110" />
                {label}
              </button>
            ))}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
