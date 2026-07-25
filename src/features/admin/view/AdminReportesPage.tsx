import { useMemo, useState } from 'react';
import { getReportData } from '../../admin-institucional/services/adminService';
import type { ReportRow } from '../../admin-institucional/types';
import {
  BarChartIcon, CalendarIcon, DownloadIcon,
  UserPlusIcon, ForumIcon, SendIcon, CampaignIcon,
  ChevronLeftIcon, ChevronRightIcon,
} from '../../../shared/components/Icon';
import type { ComponentType } from 'react';
import { Button } from '../../../shared/components/Button';

/* ── helpers ─────────────────────────────────────────────────────────────── */
function formatDateInput(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function todayIso() { return formatDateInput(new Date()); }
function thirtyDaysAgo() {
  const d = new Date(); d.setDate(d.getDate() - 30); return formatDateInput(d);
}

/* ── categories ──────────────────────────────────────────────────────────── */
const CATEGORIAS = ['Usuarios', 'Grupos', 'Mensajes', 'Anuncios'] as const;
type Categoria = (typeof CATEGORIAS)[number];

/* ── category config ─────────────────────────────────────────────────────── */
const CAT_CFG: Record<
  Categoria,
  { label: string; Icon: ComponentType<{ size?: number }>; color: string; soft: string }
> = {
  Usuarios: { label: 'Nuevos Usuarios',     Icon: UserPlusIcon, color: 'var(--c-primary)', soft: 'rgba(184,134,11,0.14)' },
  Grupos:   { label: 'Grupos Creados',      Icon: ForumIcon,    color: 'var(--c-success)', soft: 'rgba(21,128,61,0.14)'  },
  Mensajes: { label: 'Mensajes Enviados',   Icon: SendIcon,     color: '#3b82f6',          soft: 'rgba(59,130,246,0.14)' },
  Anuncios: { label: 'Anuncios Publicados', Icon: CampaignIcon, color: 'var(--c-warning)', soft: 'rgba(180,83,9,0.14)'   },
};

/* ── mini bar chart (bottom of card) ────────────────────────────────────── */
function MiniChart({ values, color, soft }: { values: number[]; color: string; soft: string }) {
  const last7 = values.slice(-7);
  const max   = Math.max(...last7, 1);
  const bars  = Array.from({ length: 7 }, (_, i) => last7[i] ?? 0);
  return (
    <div className="flex items-end gap-[3px] h-10 w-full">
      {bars.map((v, i) => {
        const pct    = Math.max((v / max) * 100, 6);
        const isLast = i === bars.length - 1;
        return (
          <div
            key={i}
            className="flex-1 rounded-t transition-all duration-500"
            style={{ height: `${pct}%`, background: isLast ? color : soft }}
          />
        );
      })}
    </div>
  );
}

/* ── summary card ─────────────────────────────────────────────────────────── */
function SummaryCard({ categoria, rows }: { categoria: Categoria; rows: ReportRow[] }) {
  const cfg   = CAT_CFG[categoria];
  const total = rows.reduce((s, r) => s + r.valor, 0);
  const sorted = [...rows].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const values = sorted.map((r) => r.valor);

  const fmt = (n: number) =>
    n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
    : n >= 10_000  ? `${(n / 1_000).toFixed(0)}K`
    : n >= 1_000   ? `${(n / 1_000).toFixed(1)}K`
    : n.toLocaleString();

  return (
    <div className="relative overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-6 shadow-[0_1px_4px_rgba(0,0,0,0.06)] transition-shadow hover:shadow-[0_4px_14px_rgba(0,0,0,0.1)]">
      {/* header */}
      <div className="mb-4 flex items-start justify-between">
        <p className="text-[13px] font-semibold text-[var(--c-text-muted)]">{cfg.label}</p>
        <span
          className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--c-text-muted)]"
          style={{ background: cfg.soft }}
        >
          <cfg.Icon size={18} />
        </span>
      </div>
      {/* big number */}
      <p className="mb-6 text-[2.5rem] font-bold leading-none tracking-tight text-[var(--c-text)]">
        {fmt(total)}
      </p>
      {/* mini chart */}
      <MiniChart values={values} color={cfg.color} soft={cfg.soft} />
    </div>
  );
}

/* ── pivot rows by date ───────────────────────────────────────────────────── */
type PivotRow = { fecha: string } & Record<Categoria, number>;

function pivotByDate(rows: ReportRow[]): PivotRow[] {
  const map = new Map<string, Record<Categoria, number>>();
  for (const r of rows) {
    if (!map.has(r.fecha)) {
      map.set(r.fecha, { Usuarios: 0, Grupos: 0, Mensajes: 0, Anuncios: 0 });
    }
    const entry = map.get(r.fecha)!;
    if ((CATEGORIAS as readonly string[]).includes(r.categoria)) {
      entry[r.categoria as Categoria] += r.valor;
    }
  }
  return [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([fecha, vals]) => ({ fecha, ...vals }));
}

/* ── sistema status ───────────────────────────────────────────────────────── */
function getSistemaEstado(mensajes: number, avg: number) {
  if (avg === 0) return { label: 'Óptimo',     dot: '#22c55e' };
  if (mensajes > avg * 1.4) return { label: 'Carga Alta', dot: '#f59e0b' };
  if (mensajes > avg * 1.2) return { label: 'Alta',       dot: '#3b82f6' };
  return                           { label: 'Óptimo',     dot: '#22c55e' };
}

/* ── page spinner ─────────────────────────────────────────────────────────── */
function Spinner() {
  return (
    <div className="flex h-32 items-center justify-center">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
    </div>
  );
}

/* ── main page ────────────────────────────────────────────────────────────── */
const PAGE_SIZE = 5;

export function AdminReportesPage() {
  const [desde, setDesde] = useState(thirtyDaysAgo());
  const [hasta, setHasta] = useState(todayIso());
  const [rows, setRows]   = useState<ReportRow[]>([]);
  const [loading, setLoading]   = useState(false);
  const [generated, setGenerated] = useState(false);
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const invalidRange = desde > hasta;

  /* generate */
  const handleGenerate = async () => {
    if (invalidRange) {
      setError('La fecha inicial no puede ser mayor que la fecha final.');
      setGenerated(false);
      return;
    }
    setLoading(true);
    setPage(0);
    setError(null);
    try {
      const data = await getReportData(desde, hasta);
      setRows(data);
      setGenerated(true);
    } catch (err) {
      setRows([]);
      setError(err instanceof Error ? err.message : 'No se pudo generar el reporte.');
      setGenerated(true);
    } finally {
      setLoading(false);
    }
  };

  /* csv export */
  const handleDownloadCsv = () => {
    const csvCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
    const csvHeader = ['Fecha', 'Categoría', 'Descriptor', 'Valor'].map(csvCell).join(',');
    const csvBody = rows.map((r) => [r.fecha, r.categoria, r.descriptor, r.valor].map(csvCell).join(',')).join('\n');
    const blob   = new Blob([`\ufeff${csvHeader}\n${csvBody}`], { type: 'text/csv;charset=utf-8;' });
    const url    = URL.createObjectURL(blob);
    const a      = document.createElement('a');
    a.href = url; a.download = `unichat-reporte-${desde}-${hasta}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  /* derived data */
  const byCategory = useMemo(
    () =>
      CATEGORIAS.reduce<Record<Categoria, ReportRow[]>>((acc, cat) => {
        acc[cat] = rows.filter((r) => r.categoria === cat);
        return acc;
      }, { Usuarios: [], Grupos: [], Mensajes: [], Anuncios: [] }),
    [rows],
  );

  const dateRows   = useMemo(() => pivotByDate(rows), [rows]);
  const avgMensajes = useMemo(
    () => dateRows.length ? dateRows.reduce((s, r) => s + r.Mensajes, 0) / dateRows.length : 0,
    [dateRows],
  );
  const totalPages  = Math.ceil(dateRows.length / PAGE_SIZE);
  const visibleRows = dateRows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="p-8">

      {/* ── Page header + date picker (same row on lg) ── */}
      <div className="mb-8 flex flex-col gap-5 border-b border-[var(--c-border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-[1.6rem] font-bold tracking-tight text-[var(--c-text)]">
            Generación de Reportes
          </h1>
          <p className="mt-1 text-sm text-[var(--c-text-muted)]">
            Analíticas y métricas del ecosistema Unichat.
          </p>
        </div>

        {/* date range + generate */}
        <div className="flex flex-wrap items-center gap-0 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
          <div className="flex items-center gap-2 px-3 py-1.5">
            <CalendarIcon size={13} className="text-[var(--c-text-subtle)]" />
            <input
              type="date"
              value={desde}
              max={hasta}
              onChange={(e) => { setDesde(e.target.value); setError(null); }}
              className="border-none bg-transparent text-sm text-[var(--c-text)] focus:outline-none focus:ring-0"
            />
          </div>
          <span className="text-[var(--c-border)] select-none">|</span>
          <div className="flex items-center gap-2 px-3 py-1.5">
            <CalendarIcon size={13} className="text-[var(--c-text-subtle)]" />
            <input
              type="date"
              value={hasta}
              min={desde}
              onChange={(e) => { setHasta(e.target.value); setError(null); }}
              className="border-none bg-transparent text-sm text-[var(--c-text)] focus:outline-none focus:ring-0"
            />
          </div>
          <div className="px-2 py-1.5">
            <Button size="sm" leading={<BarChartIcon size={13} />} loading={loading} disabled={invalidRange} onClick={handleGenerate}>
              Generar reporte
            </Button>
          </div>
        </div>
      </div>

      {/* ── Loading ── */}
      {error && !loading && (
        <div className="mb-6 rounded-[var(--radius-md)] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && <Spinner />}

      {/* ── Empty state ── */}
      {generated && !loading && !error && rows.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-[var(--c-border)] py-16 text-center">
          <BarChartIcon size={32} className="mb-3 text-[var(--c-text-subtle)] opacity-40" />
          <p className="text-sm font-medium text-[var(--c-text-muted)]">Sin datos en el rango seleccionado.</p>
          <p className="mt-1 text-xs text-[var(--c-text-subtle)]">Prueba con un período diferente.</p>
        </div>
      )}

      {/* ── Results ── */}
      {generated && !loading && rows.length > 0 && (
        <>
          {/* ── Summary cards ── */}
          <div className="mb-10 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {CATEGORIAS.map((cat) => (
              <SummaryCard key={cat} categoria={cat} rows={byCategory[cat]} />
            ))}
          </div>

          {/* ── Section header ── */}
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[1.1rem] font-bold tracking-tight text-[var(--c-text)]">
              Detalle de Actividad Diaria
            </h2>
            <Button
              size="sm"
              variant="ghost"
              leading={<DownloadIcon size={13} />}
              onClick={handleDownloadCsv}
            >
              Exportar CSV
            </Button>
          </div>

          {/* ── Data table ── */}
          <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)] shadow-[0_1px_4px_rgba(0,0,0,0.06)]">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr
                    className="text-left text-[10px] font-bold uppercase tracking-widest whitespace-nowrap"
                    style={{ background: '#1a2535', color: '#94a3b8' }}
                  >
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Nuevos Usuarios</th>
                    <th className="px-4 py-3">Grupos</th>
                    <th className="px-4 py-3">Mensajes</th>
                    <th className="px-4 py-3">Anuncios</th>
                    <th className="px-4 py-3">Estado del Sistema</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--c-border)] bg-[var(--c-bg-soft)]">
                  {visibleRows.map((r, i) => {
                    const estado  = getSistemaEstado(r.Mensajes, avgMensajes);
                    const isFirst = i === 0 && page === 0;
                    return (
                      <tr
                        key={r.fecha}
                        className={`relative transition-colors hover:bg-[var(--c-bg-raised)] ${isFirst ? 'bg-[var(--c-bg-raised)]' : ''}`}
                      >
                        {/* fecha + gold left accent on first row */}
                        <td className="relative px-4 py-3">
                          {isFirst && (
                            <span
                              className="absolute left-0 top-0 bottom-0 w-[3px]"
                              style={{ background: 'var(--c-primary)' }}
                            />
                          )}
                          <span className={`${isFirst ? 'font-semibold text-[var(--c-text)]' : 'text-[var(--c-text-muted)]'}`}>
                            {r.fecha}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[var(--c-text-muted)]">
                          +{r.Usuarios.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-[var(--c-text-muted)]">
                          {r.Grupos.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-[var(--c-text-muted)]">
                          {r.Mensajes.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-[var(--c-text-muted)]">
                          {r.Anuncios.toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1.5 rounded border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-2 py-1 text-[10px] font-semibold text-[var(--c-text-muted)]">
                            <span className="h-2 w-2 rounded-full" style={{ background: estado.dot }} />
                            {estado.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* ── Pagination footer ── */}
            <div className="flex items-center justify-between border-t border-[var(--c-border)] bg-[var(--c-bg-raised)] px-4 py-2">
              <span className="text-xs text-[var(--c-text-subtle)]">
                Mostrando {dateRows.length === 0 ? 0 : page * PAGE_SIZE + 1}
                –{Math.min((page + 1) * PAGE_SIZE, dateRows.length)} de {dateRows.length} registros
              </span>
              <div className="flex gap-1">
                <button
                  disabled={page === 0}
                  onClick={() => setPage((p) => p - 1)}
                  className="flex h-7 w-7 items-center justify-center rounded text-[var(--c-text-subtle)] transition-colors hover:bg-[var(--c-border)] disabled:opacity-30"
                >
                  <ChevronLeftIcon size={14} strokeWidth={2.5} />
                </button>
                <button
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage((p) => p + 1)}
                  className="flex h-7 w-7 items-center justify-center rounded text-[var(--c-text-subtle)] transition-colors hover:bg-[var(--c-border)] disabled:opacity-30"
                >
                  <ChevronRightIcon size={14} strokeWidth={2.5} />
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
