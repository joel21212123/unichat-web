import { useRef, useState } from 'react';
import { AcademicLayout } from '../components/AcademicLayout';
import { SectionHeading, SidePanelSearch } from '../components/sidepanels/SidePanelSearch';
import { Button } from '../../../shared/components/Button';
import {
  DownloadIcon, FolderIcon, PlusIcon, SearchIcon, TrashIcon, XIcon,
} from '../../../shared/components/Icon';
import { relativeTime } from '../../../shared/utils/time';
import { useDocuments } from '../../documents/hooks';
import { formatBytes, type DocTipo, type Documento } from '../../documents/service';
import { useSession } from '../../../app/providers/SessionProvider';

// ─── Iconos por tipo ───────────────────────────────────────────────────────
const TYPE_ICON: Record<DocTipo, string> = {
  pdf: '📕', doc: '📘', sheet: '📗', slide: '📙',
  image: '🖼️', video: '🎞️', zip: '🗜️', otro: '📄',
};

// ─── Página ────────────────────────────────────────────────────────────────
export function DocumentosPage() {
  const { user } = useSession();
  const {
    docs, loading, uploading, error,
    courses, loadingCourses,
    upload, download, remove,
  } = useDocuments();

  const [q, setQ]                 = useState('');
  const [filter, setFilter]       = useState<string>('todos');
  const [showUpload, setShowUpload] = useState(false);

  // Carpetas: cursos únicos con al menos 1 documento
  const carpetas = [...new Set(
    docs.map((d) => d.cursoNombre ?? 'Sin curso').filter(Boolean),
  )];

  const filtered = docs.filter((d) => {
    const carpeta = d.cursoNombre ?? 'Sin curso';
    if (filter !== 'todos' && carpeta !== filter) return false;
    const s = q.toLowerCase();
    return !s || d.nombre.toLowerCase().includes(s) || carpeta.toLowerCase().includes(s);
  });

  const countFor = (label: string) =>
    docs.filter((d) => (d.cursoNombre ?? 'Sin curso') === label).length;

  return (
    <AcademicLayout
      side={
        <div>
          <SidePanelSearch value={q} onChange={setQ} placeholder="Buscar documento…" />
          <SectionHeading>Carpetas</SectionHeading>
          <div className="mx-2 grid gap-1">
            <FilterRow
              label="Todos los archivos"
              count={docs.length}
              active={filter === 'todos'}
              onClick={() => setFilter('todos')}
            />
            {carpetas.map((c) => (
              <FilterRow
                key={c}
                label={c}
                count={countFor(c)}
                active={filter === c}
                onClick={() => setFilter(c)}
              />
            ))}
          </div>
        </div>
      }
    >
      <div className="flex h-full flex-col">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-3">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Documentos</h1>
            <p className="text-xs text-[var(--c-text-subtle)]">
              {filter === 'todos' ? 'Todos los archivos' : filter}
              {' · '}{filtered.length} {filtered.length === 1 ? 'archivo' : 'archivos'}
            </p>
          </div>
          <Button
            size="sm"
            leading={<PlusIcon size={14} />}
            onClick={() => setShowUpload(true)}
            disabled={loadingCourses || !courses.length}
          >
            Subir archivo
          </Button>
        </header>

        {/* Error */}
        {error && (
          <div className="mx-6 mt-3 rounded-[var(--radius-md)] border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-2 text-xs text-[var(--c-danger)]">
            {error}
          </div>
        )}

        {/* Tabla */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-[var(--radius-md)] bg-[var(--c-bg-raised)]" />
              ))}
            </div>
          ) : filtered.length ? (
            <table className="w-full border-separate border-spacing-y-1 text-sm">
              <thead className="text-left text-[10px] uppercase tracking-wider text-[var(--c-text-subtle)]">
                <tr>
                  <th className="px-3 py-2">Nombre</th>
                  <th className="px-3 py-2">Curso</th>
                  <th className="px-3 py-2">Subido por</th>
                  <th className="px-3 py-2">Fecha</th>
                  <th className="px-3 py-2 text-right">Tamaño</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((d) => (
                  <DocRow
                    key={d.id}
                    doc={d}
                    isOwner={d.subidoPor === user?.id}
                    onDownload={() => download(d)}
                    onDelete={() => remove(d)}
                  />
                ))}
              </tbody>
            </table>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <SearchIcon size={36} className="text-[var(--c-text-subtle)]" />
              <p className="text-sm text-[var(--c-text-muted)]">
                {q ? 'Sin resultados para esa búsqueda.' : 'Aún no hay documentos en este curso.'}
              </p>
              {!q && (
                <p className="text-xs text-[var(--c-text-subtle)]">
                  Sé el primero en subir un archivo.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal de subida */}
      {showUpload && (
        <UploadModal
          courses={courses}
          uploading={uploading}
          onClose={() => setShowUpload(false)}
          onUpload={async (file, grupoId, cursoId) => {
            await upload(file, grupoId, cursoId);
            setShowUpload(false);
          }}
        />
      )}
    </AcademicLayout>
  );
}

// ─── Fila de documento ─────────────────────────────────────────────────────
function DocRow({
  doc, isOwner, onDownload, onDelete,
}: {
  doc: Documento;
  isOwner: boolean;
  onDownload: () => void;
  onDelete: () => void;
}) {
  return (
    <tr className="group rounded-[var(--radius-md)] bg-[var(--c-bg-soft)] transition-colors hover:bg-[var(--c-bg-raised)]">
      <td className="rounded-l-[var(--radius-md)] px-3 py-3">
        <span className="mr-2 inline-block w-6 text-base">{TYPE_ICON[doc.tipo]}</span>
        <span className="font-medium">{doc.nombre}</span>
      </td>
      <td className="px-3 py-3 text-[var(--c-text-muted)]">{doc.cursoNombre ?? '—'}</td>
      <td className="px-3 py-3 text-[var(--c-text-muted)]">{doc.subidonombre ?? '—'}</td>
      <td className="px-3 py-3 text-[var(--c-text-muted)]">{relativeTime(doc.createdAt)}</td>
      <td className="px-3 py-3 text-right text-[var(--c-text-subtle)]">{formatBytes(doc.sizeBytes)}</td>
      <td className="rounded-r-[var(--radius-md)] px-3 py-3">
        <div className="flex items-center justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            onClick={onDownload}
            title="Descargar"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--c-text-muted)] hover:bg-[var(--c-bg)] hover:text-[var(--c-primary)]"
          >
            <DownloadIcon size={14} />
          </button>
          {isOwner && (
            <button
              onClick={onDelete}
              title="Eliminar"
              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--c-text-muted)] hover:bg-[var(--c-bg)] hover:text-[var(--c-danger)]"
            >
              <TrashIcon size={14} />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

// ─── Modal de subida ───────────────────────────────────────────────────────
function UploadModal({
  courses, uploading, onClose, onUpload,
}: {
  courses: { id: string; nombre: string; cursoId?: string | null; conversacionId?: string }[];
  uploading: boolean;
  onClose: () => void;
  onUpload: (file: File, grupoId: string, cursoId: string | null) => Promise<void>;
}) {
  const fileRef               = useRef<HTMLInputElement>(null);
  const [file, setFile]       = useState<File | null>(null);
  const [grupoId, setGrupoId] = useState(courses[0]?.id ?? '');
  const [err, setErr]         = useState('');

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 50 * 1024 * 1024) { setErr('El archivo supera el límite de 50 MB.'); return; }
    setErr('');
    setFile(f);
  };

  const handleSubmit = async () => {
    if (!file || !grupoId) return;
    setErr('');
    // Obtener cursoId del grupo seleccionado para asociar el documento al curso correcto
    const selectedCourse = courses.find((c) => c.id === grupoId);
    const cursoId = selectedCourse?.cursoId ?? null;
    try {
      await onUpload(file, grupoId, cursoId);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al subir');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-[var(--radius-xl)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-6 shadow-2xl">
        {/* Cabecera */}
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-base font-semibold">Subir archivo</h2>
          <button onClick={onClose} className="text-[var(--c-text-muted)] hover:text-[var(--c-text)]">
            <XIcon size={18} />
          </button>
        </div>

        {/* Zona de selección de archivo */}
        <input ref={fileRef} type="file" className="hidden" onChange={handleFile} />
        <button
          onClick={() => fileRef.current?.click()}
          className="mb-4 flex w-full flex-col items-center gap-2 rounded-[var(--radius-lg)] border-2 border-dashed border-[var(--c-border)] py-8 transition-colors hover:border-[var(--c-primary)] hover:bg-[var(--c-primary-soft)]"
        >
          {file ? (
            <>
              <span className="text-2xl">📄</span>
              <span className="text-sm font-medium">{file.name}</span>
              <span className="text-xs text-[var(--c-text-subtle)]">{formatBytes(file.size)}</span>
            </>
          ) : (
            <>
              <PlusIcon size={24} className="text-[var(--c-text-subtle)]" />
              <span className="text-sm text-[var(--c-text-muted)]">Haz clic para seleccionar un archivo</span>
              <span className="text-xs text-[var(--c-text-subtle)]">Máx. 50 MB</span>
            </>
          )}
        </button>

        {/* Selector de curso */}
        <label className="mb-4 block">
          <span className="mb-1 block text-xs font-medium text-[var(--c-text-muted)]">Curso</span>
          <select
            value={grupoId}
            onChange={(e) => setGrupoId(e.target.value)}
            className="w-full rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 py-2 text-sm focus:border-[var(--c-primary)] focus:outline-none"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </label>

        {err && (
          <p className="mb-3 text-xs text-[var(--c-danger)]">{err}</p>
        )}

        {/* Acciones */}
        <div className="flex justify-end gap-2">
          <Button variant="subtle" size="sm" onClick={onClose} disabled={uploading}>
            Cancelar
          </Button>
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={!file || !grupoId}
            loading={uploading}
          >
            Subir
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Fila de filtro lateral ────────────────────────────────────────────────
function FilterRow({
  label, count, active, onClick,
}: {
  label: string; count: number; active: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={[
        'flex items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors',
        active
          ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
          : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
      ].join(' ')}
    >
      <span className="inline-flex items-center gap-1.5">
        <FolderIcon size={12} /> {label}
      </span>
      <span className="text-[10px] text-[var(--c-text-subtle)]">{count}</span>
    </button>
  );
}
