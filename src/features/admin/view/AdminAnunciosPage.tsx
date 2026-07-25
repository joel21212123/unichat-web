import { useEffect, useRef, useState } from 'react';
import {
  getAnuncios, createAnuncio, updateAnuncio, deleteAnuncio, toggleAnuncio,
  uploadAnuncioMedia,
} from '../../admin-institucional/services/adminService';
import type { AnuncioAdmin } from '../../admin-institucional/types';
import { PlusIcon, EditIcon, TrashIcon, ToggleOnIcon, ToggleOffIcon, XIcon, RefreshIcon } from '../../../shared/components/Icon';
import { Button } from '../../../shared/components/Button';
import { useSession } from '../../../app/providers/SessionProvider';

const AUDIENCIA_OPTS = ['Todos', 'Alumno', 'Docente'] as const;

const PRIO_BADGE: Record<number, string> = {
  1: 'bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]',
  2: 'bg-[var(--c-warning)]/15 text-[var(--c-warning)]',
  3: 'bg-[var(--c-danger-soft)] text-[var(--c-danger)]',
};
const PRIO_LABEL: Record<number, string> = { 1: 'Normal', 2: 'Media', 3: 'Alta' };

const AUD_BADGE: Record<string, string> = {
  Todos:   'bg-[var(--c-primary-soft)] text-[var(--c-primary)]',
  Alumno:  'bg-[var(--c-secondary)]/15 text-[var(--c-secondary)]',
  Docente: 'bg-[var(--c-success)]/15 text-[var(--c-success)]',
};

function Spinner() {
  return (
    <div className="flex h-48 items-center justify-center">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
    </div>
  );
}

const inputCls = "h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none";
const textareaCls = "w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 py-2 text-sm focus:border-[var(--c-primary)] focus:outline-none resize-none";

function Label({ children }: { children: React.ReactNode }) {
  return <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">{children}</span>;
}

type MediaTipo = 'imagen' | 'video' | null;

type FormState = {
  titulo: string; contenido: string; audiencia: 'Todos' | 'Alumno' | 'Docente';
  prioridad: number; fecha_inicio: string; fecha_fin: string; activo: boolean;
  imagen_url: string; media_tipo: MediaTipo;
};

const emptyForm = (): FormState => ({
  titulo: '', contenido: '', audiencia: 'Todos',
  prioridad: 1, fecha_inicio: new Date().toISOString().slice(0, 10),
  fecha_fin: '', activo: true, imagen_url: '', media_tipo: null,
});

function detectMediaTipo(url: string): MediaTipo {
  if (!url) return null;
  const ext = url.split('?')[0].split('.').pop()?.toLowerCase();
  if (['mp4', 'webm', 'mov', 'avi', 'mkv'].includes(ext ?? '')) return 'video';
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'svg'].includes(ext ?? '')) return 'imagen';
  return 'imagen';
}

function MediaPreview({ url, tipo }: { url: string; tipo: MediaTipo }) {
  if (!url) return null;
  const t = tipo ?? detectMediaTipo(url);
  if (t === 'video') {
    return (
      <video
        src={url} controls className="w-full max-h-40 rounded-[var(--radius-sm)] object-cover mt-2"
        onError={(e) => { (e.target as HTMLVideoElement).style.display = 'none'; }}
      />
    );
  }
  return (
    <img
      src={url} alt="preview"
      className="w-full max-h-40 rounded-[var(--radius-sm)] object-cover mt-2"
      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
    />
  );
}

export function AdminAnunciosPage() {
  const { user } = useSession();
  const [items, setItems] = useState<AnuncioAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<'create' | AnuncioAdmin | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const load = () => { setLoading(true); getAnuncios().then(setItems).finally(() => setLoading(false)); };
  useEffect(load, []);

  const openCreate = () => { setForm(emptyForm()); setUploadError(''); setModal('create'); };
  const openEdit = (a: AnuncioAdmin) => {
    const tipo = detectMediaTipo(a.imagen_url ?? '');
    setForm({
      titulo: a.titulo, contenido: a.contenido, audiencia: a.audiencia,
      prioridad: a.prioridad, activo: a.activo, imagen_url: a.imagen_url ?? '',
      media_tipo: tipo,
      fecha_inicio: a.fecha_inicio?.slice(0, 10) ?? '',
      fecha_fin: a.fecha_fin?.slice(0, 10) ?? '',
    });
    setUploadError('');
    setModal(a);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    // Validate video duration client-side
    if (file.type.startsWith('video/')) {
      const duration = await getVideoDuration(file);
      if (duration > 30) {
        setUploadError('El video supera los 30 segundos. Por favor, recórtalo antes de subir.');
        e.target.value = '';
        return;
      }
    }

    setUploading(true);
    const result = await uploadAnuncioMedia(file);
    setUploading(false);

    if (!result) {
      setUploadError('Error al subir el archivo. Verifica que el bucket "anuncios-media" esté creado en Supabase Storage.');
      return;
    }
    setForm((f) => ({ ...f, imagen_url: result.url, media_tipo: result.tipo }));
  };

  const handleToggle = async (a: AnuncioAdmin) => {
    try { await toggleAnuncio(a.id, !a.activo); } catch { /* noop */ }
    load();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('¿Eliminar este anuncio?')) return;
    try { await deleteAnuncio(id); } catch { /* noop */ }
    load();
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        ...form,
        creado_por: user?.id ?? null,
        imagen_url: form.imagen_url || null,
        fecha_fin: form.fecha_fin || null,
      };
      if (modal === 'create') await createAnuncio(payload as any);
      else if (modal) await updateAnuncio((modal as AnuncioAdmin).id, payload as any);
      setModal(null);
      load();
    } catch {
      setUploadError('Error al guardar. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Anuncios Institucionales</h1>
          <p className="mt-0.5 text-sm text-[var(--c-text-muted)]">Comunicados para alumnos y docentes</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--c-border)] px-3 py-2 text-xs text-[var(--c-text-muted)] hover:border-[var(--c-primary)] hover:text-[var(--c-primary)]">
            <RefreshIcon size={12} /> Actualizar
          </button>
          <Button size="sm" leading={<PlusIcon size={13} />} onClick={openCreate}>Nuevo anuncio</Button>
        </div>
      </div>

      {loading ? <Spinner /> : (
        <div className="space-y-3">
          {items.length === 0 && (
            <div className="flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-dashed border-[var(--c-border)] py-16 text-center">
              <p className="text-2xl mb-2">📢</p>
              <p className="font-semibold">Sin anuncios</p>
              <p className="mt-1 text-sm text-[var(--c-text-muted)]">Crea el primer anuncio para tus usuarios</p>
            </div>
          )}
          {items.map((a) => (
            <div key={a.id} className="flex gap-4 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-4 hover:border-[var(--c-primary)]/30 transition-colors">
              {/* Media thumbnail */}
              {a.imagen_url && (
                <div className="h-20 w-28 shrink-0 overflow-hidden rounded-[var(--radius-sm)] bg-[var(--c-bg-raised)]">
                  {detectMediaTipo(a.imagen_url) === 'video' ? (
                    <video src={a.imagen_url} className="h-full w-full object-cover" muted />
                  ) : (
                    <img src={a.imagen_url} alt="" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  )}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold leading-tight">{a.titulo}</p>
                    <p className="mt-0.5 text-xs text-[var(--c-text-subtle)] line-clamp-2">{a.contenido}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button onClick={() => handleToggle(a)} className={`${a.activo ? 'text-[var(--c-success)]' : 'text-[var(--c-text-subtle)]'} hover:opacity-75 transition-opacity`}>
                      {a.activo ? <ToggleOnIcon size={20} /> : <ToggleOffIcon size={20} />}
                    </button>
                    <button onClick={() => openEdit(a)} className="rounded p-1.5 text-[var(--c-text-subtle)] hover:bg-[var(--c-primary-soft)] hover:text-[var(--c-primary)]"><EditIcon size={13} /></button>
                    <button onClick={() => handleDelete(a.id)} className="rounded p-1.5 text-[var(--c-text-subtle)] hover:bg-[var(--c-danger-soft)] hover:text-[var(--c-danger)]"><TrashIcon size={13} /></button>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${AUD_BADGE[a.audiencia]}`}>{a.audiencia}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${PRIO_BADGE[a.prioridad] ?? ''}`}>{PRIO_LABEL[a.prioridad] ?? a.prioridad}</span>
                  {a.imagen_url && (
                    <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]">
                      {detectMediaTipo(a.imagen_url) === 'video' ? '🎬 Video' : '🖼 Imagen'}
                    </span>
                  )}
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${a.activo ? 'bg-[var(--c-success)]/15 text-[var(--c-success)]' : 'bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]'}`}>
                    {a.activo ? 'Publicado' : 'Borrador'}
                  </span>
                </div>
                <p className="mt-1.5 text-[10px] text-[var(--c-text-subtle)]">
                  Por: {a.nombre_creador ?? '—'} · Desde: {a.fecha_inicio?.slice(0, 10)}
                  {a.fecha_fin && ` hasta ${a.fecha_fin.slice(0, 10)}`}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal !== null && (
        <div className="uc-modal-backdrop" onClick={() => setModal(null)}>
          <div className="uc-modal-panel w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
              <h3 className="text-base font-semibold">{modal === 'create' ? 'Nuevo anuncio' : 'Editar anuncio'}</h3>
              <button onClick={() => setModal(null)} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]"><XIcon size={16} /></button>
            </div>
            <div className="space-y-4 overflow-y-auto p-5 max-h-[70vh]">
              <label className="block">
                <Label>Título</Label>
                <input className={inputCls} value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} />
              </label>
              <label className="block">
                <Label>Contenido</Label>
                <textarea className={textareaCls} rows={4} value={form.contenido} onChange={(e) => setForm({ ...form, contenido: e.target.value })} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <Label>Audiencia</Label>
                  <select className={inputCls} value={form.audiencia} onChange={(e) => setForm({ ...form, audiencia: e.target.value as any })}>
                    {AUDIENCIA_OPTS.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </label>
                <label className="block">
                  <Label>Prioridad</Label>
                  <select className={inputCls} value={form.prioridad} onChange={(e) => setForm({ ...form, prioridad: +e.target.value })}>
                    <option value={1}>Normal</option>
                    <option value={2}>Media</option>
                    <option value={3}>Alta</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <Label>Fecha inicio</Label>
                  <input type="date" className={inputCls} value={form.fecha_inicio} onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })} />
                </label>
                <label className="block">
                  <Label>Fecha fin (opcional)</Label>
                  <input type="date" className={inputCls} value={form.fecha_fin} onChange={(e) => setForm({ ...form, fecha_fin: e.target.value })} />
                </label>
              </div>

              {/* Media upload */}
              <div>
                <Label>Imagen o video (máx. 30 seg.)</Label>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="flex w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] border border-dashed border-[var(--c-border)] py-3 text-sm text-[var(--c-text-muted)] transition-colors hover:border-[var(--c-primary)] hover:text-[var(--c-primary)] disabled:opacity-50"
                  >
                    {uploading ? (
                      <><span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" /> Subiendo…</>
                    ) : (
                      <>{form.imagen_url ? '🔄 Cambiar archivo' : '📁 Subir imagen o video'}</>
                    )}
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*,video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  {uploadError && <p className="text-xs text-[var(--c-danger)]">{uploadError}</p>}
                  <div className="relative">
                    <Label>URL directa (alternativa)</Label>
                    <input
                      className={inputCls}
                      value={form.imagen_url}
                      placeholder="https://…"
                      onChange={(e) => setForm({ ...form, imagen_url: e.target.value, media_tipo: detectMediaTipo(e.target.value) })}
                    />
                  </div>
                  {form.imagen_url && <MediaPreview url={form.imagen_url} tipo={form.media_tipo} />}
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} className="rounded" />
                Publicar inmediatamente
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-[var(--c-border)] px-5 py-3">
              <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Cancelar</Button>
              <Button size="sm" loading={saving} onClick={handleSave} disabled={!form.titulo || uploading}>Guardar</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      window.URL.revokeObjectURL(video.src);
      resolve(video.duration);
    };
    video.onerror = () => resolve(0);
    video.src = URL.createObjectURL(file);
  });
}
