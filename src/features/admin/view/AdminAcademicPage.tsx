import { useEffect, useState } from 'react';
import {
  getCarreras, createCarrera, updateCarrera, deleteCarrera,
  getCiclos, createCiclo, updateCiclo, deleteCiclo,
  getCursos, createCurso, updateCurso, deleteCurso, setCursoChatHabilitado,
  getGrupos, createGrupo, deleteGrupo,
  getGrupoMembers, addGrupoMember, removeGrupoMember, getAvailableUsers,
  getAllUsers,
} from '../../admin-institucional/services/adminService';
import type {
  CarreraAdmin, CicloAdmin, CursoAdmin, GrupoAdmin, GrupoMiembro, AdminUser,
} from '../../admin-institucional/types';
import { PlusIcon, TrashIcon, EditIcon, XIcon, UsersIcon, RefreshIcon } from '../../../shared/components/Icon';
import { Button } from '../../../shared/components/Button';

type Tab = 'carreras' | 'ciclos' | 'cursos' | 'grupos';
const TABS: { id: Tab; label: string; desc: string }[] = [
  { id: 'carreras', label: 'Carreras',  desc: 'Programas académicos' },
  { id: 'ciclos',   label: 'Ciclos',    desc: 'Períodos académicos' },
  { id: 'cursos',   label: 'Cursos',    desc: 'Asignaturas' },
  { id: 'grupos',   label: 'Grupos',    desc: 'Grupos y miembros' },
];

const CICLO_ESTADOS = ['Abierto', 'Planificado', 'Cerrado'] as const;

function Spinner() {
  return (
    <div className="flex h-48 items-center justify-center">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="uc-modal-backdrop" onClick={onClose}>
      <div className="uc-modal-panel w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
          <h3 className="text-base font-semibold">{title}</h3>
          <button onClick={onClose} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]">
            <XIcon size={16} />
          </button>
        </div>
        <div className="overflow-y-auto p-5 space-y-4" style={{ maxHeight: 'calc(100vh - 10rem)' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

const inputCls = "h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none";
const textareaCls = "w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 py-2 text-sm focus:border-[var(--c-primary)] focus:outline-none resize-none";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">{label}</span>
      {children}
    </label>
  );
}

function Badge({ active, label }: { active: boolean; label?: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${active ? 'bg-[var(--c-success)]/15 text-[var(--c-success)]' : 'bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]'}`}>
      {label ?? (active ? 'Activo' : 'Inactivo')}
    </span>
  );
}

function ErrorBanner({ message, onClose }: { message: string | null; onClose: () => void }) {
  if (!message) return null;
  return (
    <div className="mb-4 rounded-md border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-3 text-sm text-[var(--c-danger)]">
      {message}
      <button onClick={onClose} className="ml-3 underline">Cerrar</button>
    </div>
  );
}

function ActionRow({ onEdit, onDelete }: { onEdit?: () => void; onDelete: () => void }) {
  return (
    <td className="px-4 py-3 text-right space-x-1">
      {onEdit && (
        <button onClick={onEdit} className="rounded p-1.5 text-[var(--c-text-subtle)] hover:bg-[var(--c-primary-soft)] hover:text-[var(--c-primary)]">
          <EditIcon size={13} />
        </button>
      )}
      <button onClick={onDelete} className="rounded p-1.5 text-[var(--c-text-subtle)] hover:bg-[var(--c-danger-soft)] hover:text-[var(--c-danger)]">
        <TrashIcon size={13} />
      </button>
    </td>
  );
}

// ── CARRERAS ────────────────────────────────────────────────────────────────
function CarrerasTab() {
  const [items, setItems] = useState<CarreraAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<'create' | CarreraAdmin | null>(null);
  const [form, setForm] = useState({ nombre: '', codigo: '', descripcion: '', activa: true });
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    getCarreras()
      .then(setItems)
      .catch((e) => setError(e instanceof Error ? e.message : 'No se pudieron cargar las carreras'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const open = (item?: CarreraAdmin) => {
    setForm(item
      ? { nombre: item.nombre, codigo: item.codigo ?? '', descripcion: item.descripcion ?? '', activa: item.activa }
      : { nombre: '', codigo: '', descripcion: '', activa: true }
    );
    setModal(item ?? 'create');
  };

  const save = async () => {
    setError(null);
    try {
      const payload = { nombre: form.nombre, codigo: form.codigo || null, descripcion: form.descripcion || null, activa: form.activa };
      if (modal === 'create') await createCarrera(payload);
      else if (modal) await updateCarrera((modal as CarreraAdmin).id, payload);
      setModal(null); load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar la carrera');
    }
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-[var(--c-text-muted)]">{items.length} carrera{items.length !== 1 ? 's' : ''}</p>
        <Button size="sm" leading={<PlusIcon size={13} />} onClick={() => open()}>Nueva carrera</Button>
      </div>
      <ErrorBanner message={error} onClose={() => setError(null)} />
      {loading ? <Spinner /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.length === 0 && <p className="col-span-2 py-10 text-center text-sm text-[var(--c-text-subtle)]">Sin carreras registradas.</p>}
          {items.map((c) => (
            <div key={c.id} className="group flex items-start justify-between rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-4 hover:border-[var(--c-primary)]/30 transition-colors">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-semibold">{c.nombre}</p>
                  <Badge active={c.activa} label={c.activa ? 'Activa' : 'Inactiva'} />
                </div>
                {c.codigo && <p className="mt-0.5 text-xs text-[var(--c-text-subtle)]">Código: {c.codigo}</p>}
                {c.descripcion && <p className="mt-1 text-xs text-[var(--c-text-muted)] line-clamp-2">{c.descripcion}</p>}
              </div>
              <div className="ml-3 flex shrink-0 gap-1">
                <button onClick={() => open(c)} className="rounded p-1.5 text-[var(--c-text-subtle)] hover:bg-[var(--c-primary-soft)] hover:text-[var(--c-primary)]"><EditIcon size={13} /></button>
                <button onClick={async () => { if (window.confirm('¿Eliminar esta carrera?')) { setError(null); try { await deleteCarrera(c.id); setItems((prev) => prev.filter((item) => item.id !== c.id)); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo eliminar la carrera'); } } }} className="rounded p-1.5 text-[var(--c-text-subtle)] hover:bg-[var(--c-danger-soft)] hover:text-[var(--c-danger)]"><TrashIcon size={13} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      {modal !== null && (
        <Modal title={modal === 'create' ? 'Nueva carrera' : 'Editar carrera'} onClose={() => setModal(null)}>
          <Field label="Nombre"><input className={inputCls} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej: Ingeniería de Sistemas" /></Field>
          <Field label="Código"><input className={inputCls} value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} placeholder="Ej: ING-SIS" /></Field>
          <Field label="Descripción">
            <textarea className={textareaCls} rows={3} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.activa} onChange={(e) => setForm({ ...form, activa: e.target.checked })} className="rounded" />
            Carrera activa
          </label>
          <div className="flex justify-end gap-2 border-t border-[var(--c-border)] pt-4">
            <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Cancelar</Button>
            <Button size="sm" onClick={save} disabled={!form.nombre}>Guardar</Button>
          </div>
        </Modal>
      )}
    </>
  );
}

// ── CICLOS ──────────────────────────────────────────────────────────────────
function CiclosTab() {
  const [items, setItems] = useState<CicloAdmin[]>([]);
  const [carreras, setCarreras] = useState<CarreraAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<'create' | CicloAdmin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    nombre: '', carrera_id: '', anio: new Date().getFullYear(), periodo: 1,
    fecha_inicio: '', fecha_fin: '', estado: 'Abierto' as typeof CICLO_ESTADOS[number], activo: true,
  });

  const load = () => {
    setLoading(true);
    Promise.all([getCiclos(), getCarreras()])
      .then(([c, ca]) => { setItems(c); setCarreras(ca); })
      .catch((e) => setError(e instanceof Error ? e.message : 'No se pudieron cargar los ciclos'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const open = (item?: CicloAdmin) => {
    setForm(item
      ? {
          nombre: item.nombre, carrera_id: item.carrera_id ?? '',
          anio: item.anio ?? new Date().getFullYear(), periodo: item.periodo ?? 1,
          fecha_inicio: item.fecha_inicio?.slice(0, 10) ?? '',
          fecha_fin: item.fecha_fin?.slice(0, 10) ?? '',
          estado: (item.estado as typeof CICLO_ESTADOS[number]) ?? 'Abierto', activo: item.activo,
        }
      : { nombre: '', carrera_id: '', anio: new Date().getFullYear(), periodo: 1, fecha_inicio: '', fecha_fin: '', estado: 'Abierto', activo: true }
    );
    setModal(item ?? 'create');
  };

  const save = async () => {
    setError(null);
    try {
      const payload = {
        nombre: form.nombre,
        carrera_id: form.carrera_id || null,
        anio: form.anio,
        periodo: form.periodo,
        fecha_inicio: form.fecha_inicio || null,
        fecha_fin: form.fecha_fin || null,
        estado: form.estado,
        activo: form.activo,
      };
      if (modal === 'create') await createCiclo(payload as any);
      else if (modal) await updateCiclo((modal as CicloAdmin).id, payload as any);
      setModal(null); load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el ciclo');
    }
  };

  const estadoBadge = (e: string) => {
    const map: Record<string, string> = {
      Abierto: 'bg-[var(--c-success)]/15 text-[var(--c-success)]',
      Planificado: 'bg-[var(--c-warning)]/15 text-[var(--c-warning)]',
      Cerrado: 'bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]',
    };
    return map[e] ?? map.Cerrado;
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-[var(--c-text-muted)]">{items.length} ciclo{items.length !== 1 ? 's' : ''}</p>
        <Button size="sm" leading={<PlusIcon size={13} />} onClick={() => open()}>Nuevo ciclo</Button>
      </div>
      <ErrorBanner message={error} onClose={() => setError(null)} />
      {loading ? <Spinner /> : (
        <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] text-left text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Carrera</th>
                <th className="px-4 py-3">Año · Período</th>
                <th className="px-4 py-3">Fechas</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Chat</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--c-border)]">
              {items.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-sm text-[var(--c-text-subtle)]">Sin ciclos registrados.</td></tr>}
              {items.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--c-bg-soft)]">
                  <td className="px-4 py-3 font-medium">{c.nombre}</td>
                  <td className="px-4 py-3 text-[var(--c-text-muted)]">{c.carrera_nombre ?? '—'}</td>
                  <td className="px-4 py-3 text-[var(--c-text-muted)]">{c.anio} · P{c.periodo}</td>
                  <td className="px-4 py-3 text-xs text-[var(--c-text-subtle)]">
                    {c.fecha_inicio ? c.fecha_inicio.slice(0, 10) : '—'} → {c.fecha_fin ? c.fecha_fin.slice(0, 10) : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${estadoBadge(c.estado)}`}>{c.estado}</span>
                  </td>
                  <ActionRow onEdit={() => open(c)} onDelete={async () => { if (window.confirm('¿Eliminar ciclo?')) { setError(null); try { await deleteCiclo(c.id); setItems((prev) => prev.filter((item) => item.id !== c.id)); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo eliminar el ciclo'); } } }} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modal !== null && (
        <Modal title={modal === 'create' ? 'Nuevo ciclo' : 'Editar ciclo'} onClose={() => setModal(null)}>
          <Field label="Nombre"><input className={inputCls} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej: 2025-I" /></Field>
          <Field label="Carrera">
            <select className={inputCls} value={form.carrera_id} onChange={(e) => setForm({ ...form, carrera_id: e.target.value })}>
              <option value="">Sin carrera específica</option>
              {carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Año"><input type="number" className={inputCls} value={form.anio} onChange={(e) => setForm({ ...form, anio: +e.target.value })} /></Field>
            <Field label="Período"><input type="number" min={1} max={4} className={inputCls} value={form.periodo} onChange={(e) => setForm({ ...form, periodo: +e.target.value })} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fecha inicio"><input type="date" className={inputCls} value={form.fecha_inicio} onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })} /></Field>
            <Field label="Fecha fin"><input type="date" className={inputCls} value={form.fecha_fin} onChange={(e) => setForm({ ...form, fecha_fin: e.target.value })} /></Field>
          </div>
          <Field label="Estado">
            <select className={inputCls} value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value as any })}>
              {CICLO_ESTADOS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} className="rounded" />
            Ciclo activo
          </label>
          <div className="flex justify-end gap-2 border-t border-[var(--c-border)] pt-4">
            <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Cancelar</Button>
            <Button size="sm" onClick={save} disabled={!form.nombre}>Guardar</Button>
          </div>
        </Modal>
      )}
    </>
  );
}

// ── CURSOS ──────────────────────────────────────────────────────────────────
function CursosTab() {
  const [items, setItems]     = useState<CursoAdmin[]>([]);
  const [carreras, setCarreras] = useState<CarreraAdmin[]>([]);
  const [ciclos, setCiclos]   = useState<CicloAdmin[]>([]);
  const [docentes, setDocentes] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal]     = useState<'create' | CursoAdmin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm]       = useState({
    nombre: '', codigo: '', descripcion: '', creditos: 3,
    carrera_id: '', ciclo_id: '', docente_id: '', activo: true,
  });

  const load = () => {
    setLoading(true);
    Promise.all([getCursos(), getCarreras(), getCiclos(), getAllUsers()])
      .then(([c, ca, ci, u]) => {
        setItems(c); setCarreras(ca); setCiclos(ci);
        setDocentes(u.users.filter((x) => x.rol === 'Docente' || x.rol === 'Administrador'));
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'No se pudieron cargar los cursos'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const open = (item?: CursoAdmin) => {
    setForm(item
      ? {
          nombre: item.nombre, codigo: item.codigo ?? '', descripcion: item.descripcion ?? '',
          creditos: item.creditos ?? 3, carrera_id: item.carrera_id ?? '',
          ciclo_id: item.ciclo_id ?? '', docente_id: item.docente_id ?? '', activo: item.activo,
        }
      : { nombre: '', codigo: '', descripcion: '', creditos: 3, carrera_id: '', ciclo_id: '', docente_id: '', activo: true }
    );
    setModal(item ?? 'create');
  };

  const save = async () => {
    setError(null);
    try {
      const payload = {
        nombre: form.nombre, codigo: form.codigo || null, descripcion: form.descripcion || null,
        creditos: form.creditos, carrera_id: form.carrera_id || null,
        ciclo_id: form.ciclo_id || null, docente_id: form.docente_id || null, activo: form.activo,
      };
      if (modal === 'create') await createCurso(payload as any);
      else if (modal) await updateCurso((modal as CursoAdmin).id, payload as any);
      setModal(null); load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el curso');
    }
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-[var(--c-text-muted)]">{items.length} curso{items.length !== 1 ? 's' : ''}</p>
        <Button size="sm" leading={<PlusIcon size={13} />} onClick={() => open()}>Nuevo curso</Button>
      </div>
      <ErrorBanner message={error} onClose={() => setError(null)} />
      {loading ? <Spinner /> : (
        <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] text-left text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Carrera</th>
                <th className="px-4 py-3">Ciclo</th>
                <th className="px-4 py-3">Docente</th>
                <th className="px-4 py-3">Créditos</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--c-border)]">
              {items.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-sm text-[var(--c-text-subtle)]">Sin cursos registrados.</td></tr>}
              {items.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--c-bg-soft)]">
                  <td className="px-4 py-3 font-medium">{c.nombre}</td>
                  <td className="px-4 py-3 text-[var(--c-text-muted)]">{c.carrera_nombre || '—'}</td>
                  <td className="px-4 py-3 text-[var(--c-text-muted)]">{c.ciclo_nombre || '—'}</td>
                  <td className="px-4 py-3 text-[var(--c-text-muted)]">{c.docente_nombre || '—'}</td>
                  <td className="px-4 py-3 text-[var(--c-text-muted)]">{c.creditos ?? 3}</td>
                  <td className="px-4 py-3"><Badge active={c.activo} /></td>
                  <td className="px-4 py-3">
                    <button
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${c.chat_habilitado ? 'bg-[var(--c-success)]/15 text-[var(--c-success)]' : 'bg-[var(--c-danger)]/15 text-[var(--c-danger)]'}`}
                      onClick={async () => {
                        try {
                          await setCursoChatHabilitado(c.id, !c.chat_habilitado);
                          setItems((prev) => prev.map((item) => item.id === c.id ? { ...item, chat_habilitado: !c.chat_habilitado } : item));
                        } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cambiar el chat'); }
                      }}
                    >{c.chat_habilitado ? 'Habilitado' : 'Bloqueado'}</button>
                  </td>
                  <ActionRow onEdit={() => open(c)} onDelete={async () => { if (window.confirm('¿Eliminar curso?')) { setError(null); try { await deleteCurso(c.id); setItems((prev) => prev.filter((item) => item.id !== c.id)); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo eliminar el curso'); } } }} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modal !== null && (
        <Modal title={modal === 'create' ? 'Nuevo curso' : 'Editar curso'} onClose={() => setModal(null)}>
          <Field label="Nombre"><input className={inputCls} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej: Cálculo I" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Código"><input className={inputCls} value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} /></Field>
            <Field label="Créditos"><input type="number" min={1} max={12} className={inputCls} value={form.creditos} onChange={(e) => setForm({ ...form, creditos: +e.target.value })} /></Field>
          </div>
          <Field label="Descripción">
            <textarea className="w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 py-2 text-sm focus:border-[var(--c-primary)] focus:outline-none resize-none" rows={2} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
          </Field>
          <Field label="Carrera">
            <select className={inputCls} value={form.carrera_id} onChange={(e) => setForm({ ...form, carrera_id: e.target.value })}>
              <option value="">Seleccionar carrera…</option>
              {carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </Field>
          <Field label="Ciclo">
            <select className={inputCls} value={form.ciclo_id} onChange={(e) => setForm({ ...form, ciclo_id: e.target.value })}>
              <option value="">Seleccionar ciclo…</option>
              {ciclos.map((c) => <option key={c.id} value={c.id}>{c.nombre}{c.carrera_nombre ? ` — ${c.carrera_nombre}` : ''}</option>)}
            </select>
          </Field>
          <Field label="Docente">
            <select className={inputCls} value={form.docente_id} onChange={(e) => setForm({ ...form, docente_id: e.target.value })}>
              <option value="">Sin asignar</option>
              {docentes.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} className="rounded" />
            Curso activo
          </label>
          <div className="flex justify-end gap-2 border-t border-[var(--c-border)] pt-4">
            <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Cancelar</Button>
            <Button size="sm" onClick={save} disabled={!form.nombre}>Guardar</Button>
          </div>
        </Modal>
      )}
    </>
  );
}

// ── GRUPOS ──────────────────────────────────────────────────────────────────
function GruposTab() {
  const [items, setItems]       = useState<GrupoAdmin[]>([]);
  const [cursos, setCursos]     = useState<CursoAdmin[]>([]);
  const [loading, setLoading]   = useState(true);
  const [createModal, setCreateModal] = useState(false);
  const [form, setForm]         = useState({ nombre: '', curso_id: '' });
  const [membersModal, setMembersModal] = useState<GrupoAdmin | null>(null);
  const [members, setMembers]   = useState<GrupoMiembro[]>([]);
  const [available, setAvailable] = useState<AdminUser[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([getGrupos(), getCursos()])
      .then(([g, c]) => { setItems(g); setCursos(c); })
      .catch((e) => setError(e instanceof Error ? e.message : 'No se pudieron cargar los grupos'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const handleCreate = async () => {
    setCreateError(null);
    setCreating(true);
    try {
      await createGrupo({ nombre: form.nombre, curso_id: form.curso_id, docente_id: null });
      setCreateModal(false);
      setForm({ nombre: '', curso_id: '' });
      load();
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : 'No se pudo crear el grupo');
    } finally {
      setCreating(false);
    }
  };

  const openMembers = async (g: GrupoAdmin) => {
    setMembersModal(g);
    setMembersLoading(true);
    const [m, a] = await Promise.all([getGrupoMembers(g.id), getAvailableUsers(g.id)]);
    setMembers(m);
    setAvailable(a);
    setMembersLoading(false);
  };

  const handleAddMember = async (grupoId: string, userId: string) => {
    setAddingMember(true);
    setError(null);
    try {
      await addGrupoMember(grupoId, userId);
      const [m, a] = await Promise.all([getGrupoMembers(grupoId), getAvailableUsers(grupoId)]);
      setMembers(m); setAvailable(a); load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo agregar el miembro');
    }
    finally { setAddingMember(false); }
  };

  const handleRemoveMember = async (grupoId: string, userId: string) => {
    setError(null);
    try {
      await removeGrupoMember(grupoId, userId);
      const [m, a] = await Promise.all([getGrupoMembers(grupoId), getAvailableUsers(grupoId)]);
      setMembers(m); setAvailable(a); load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo eliminar el miembro');
    }
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-[var(--c-text-muted)]">{items.length} grupo{items.length !== 1 ? 's' : ''}</p>
        <Button size="sm" leading={<PlusIcon size={13} />} onClick={() => setCreateModal(true)}>Nuevo grupo</Button>
      </div>
      <ErrorBanner message={error} onClose={() => setError(null)} />
      {loading ? <Spinner /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.length === 0 && <p className="col-span-2 py-10 text-center text-sm text-[var(--c-text-subtle)]">Sin grupos registrados.</p>}
          {items.map((g) => (
            <div key={g.id} className="group flex items-start justify-between rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-4 hover:border-[var(--c-primary)]/30 transition-colors">
              <div className="min-w-0">
                <p className="font-semibold">{g.nombre}</p>
                <p className="mt-0.5 text-xs text-[var(--c-text-muted)]">Curso: {g.curso_nombre || '—'}</p>
                <p className="mt-0.5 text-xs text-[var(--c-text-subtle)]">Docente: {g.docente_nombre || 'Sin asignar'}</p>
                <div className="mt-2 flex items-center gap-1.5">
                  <UsersIcon size={11} className="text-[var(--c-text-subtle)]" />
                  <span className="text-xs text-[var(--c-text-subtle)]">{g.cantidad_miembros ?? 0} miembro{(g.cantidad_miembros ?? 0) !== 1 ? 's' : ''}</span>
                </div>
              </div>
              <div className="ml-3 flex shrink-0 gap-1">
                <button
                  onClick={() => openMembers(g)}
                  className="rounded p-1.5 text-[var(--c-text-subtle)] hover:bg-[var(--c-primary-soft)] hover:text-[var(--c-primary)]"
                  title="Gestionar miembros"
                >
                  <UsersIcon size={13} />
                </button>
                <button
                  onClick={async () => { if (window.confirm('¿Eliminar grupo?')) { setError(null); try { await deleteGrupo(g.id); setItems((prev) => prev.filter((item) => item.id !== g.id)); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo eliminar el grupo'); } } }}
                  className="rounded p-1.5 text-[var(--c-text-subtle)] hover:bg-[var(--c-danger-soft)] hover:text-[var(--c-danger)]"
                >
                  <TrashIcon size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {createModal && (
        <Modal title="Nuevo grupo académico" onClose={() => { if (!creating) setCreateModal(false); }}>
          <Field label="Nombre del grupo"><input className={inputCls} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej: Grupo A" /></Field>
          <Field label="Curso">
            <select className={inputCls} value={form.curso_id} onChange={(e) => setForm({ ...form, curso_id: e.target.value })}>
              <option value="">Seleccionar curso…</option>
              {cursos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </Field>
          {createError && (
            <div className="rounded-md border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">
              {createError}
            </div>
          )}
          <div className="flex justify-end gap-2 border-t border-[var(--c-border)] pt-4">
            <Button variant="ghost" size="sm" onClick={() => setCreateModal(false)} disabled={creating}>Cancelar</Button>
            <Button size="sm" onClick={handleCreate} loading={creating} disabled={!form.nombre || !form.curso_id}>Crear grupo</Button>
          </div>
        </Modal>
      )}

      {membersModal && (
        <Modal title={`Miembros — ${membersModal.nombre}`} onClose={() => setMembersModal(null)}>
          <div className="mb-1 flex items-center justify-between">
            <p className="text-xs text-[var(--c-text-subtle)]">Curso: {membersModal.curso_nombre}</p>
            <button onClick={async () => { setMembersLoading(true); const [m, a] = await Promise.all([getGrupoMembers(membersModal.id), getAvailableUsers(membersModal.id)]); setMembers(m); setAvailable(a); setMembersLoading(false); }} className="text-[var(--c-text-subtle)] hover:text-[var(--c-primary)]"><RefreshIcon size={13} /></button>
          </div>
          {membersLoading ? <Spinner /> : (
            <div className="space-y-4">
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">Miembros actuales ({members.length})</p>
                <ul className="divide-y divide-[var(--c-border)] rounded-[var(--radius-sm)] border border-[var(--c-border)] max-h-48 overflow-y-auto">
                  {members.length === 0 && <li className="px-3 py-3 text-xs text-[var(--c-text-subtle)]">Sin miembros todavía.</li>}
                  {members.map((m) => (
                    <li key={m.usuario_id} className="flex items-center justify-between px-3 py-2.5">
                      <div>
                        <p className="text-sm font-medium">{m.nombre}</p>
                        <p className="text-[10px] text-[var(--c-text-subtle)]">{m.institutional_email} · {m.rol_en_grupo}</p>
                      </div>
                      <button onClick={() => handleRemoveMember(membersModal.id, m.usuario_id)} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-danger)]"><XIcon size={12} /></button>
                    </li>
                  ))}
                </ul>
              </div>
              {available.length > 0 && (
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">Agregar usuario</p>
                  <select
                    disabled={addingMember}
                    onChange={(e) => { if (e.target.value) { handleAddMember(membersModal.id, e.target.value); e.target.value = ''; } }}
                    defaultValue=""
                    className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:outline-none disabled:opacity-50"
                  >
                    <option value="" disabled>Seleccionar usuario para agregar…</option>
                    {available.map((u) => <option key={u.id} value={u.id}>{u.nombre} ({u.rol})</option>)}
                  </select>
                  {addingMember && <p className="mt-1 text-xs text-[var(--c-text-subtle)]">Agregando…</p>}
                </div>
              )}
              {available.length === 0 && members.length > 0 && (
                <p className="text-xs text-center text-[var(--c-text-subtle)]">Todos los usuarios activos ya son miembros.</p>
              )}
            </div>
          )}
        </Modal>
      )}
    </>
  );
}

// ── MAIN PAGE ────────────────────────────────────────────────────────────────
export function AdminAcademicPage() {
  const [tab, setTab] = useState<Tab>('carreras');

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Catálogo Académico</h1>
        <p className="mt-0.5 text-sm text-[var(--c-text-muted)]">Gestiona carreras, ciclos, cursos y grupos</p>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex gap-0 rounded-[var(--radius-md)] border border-[var(--c-border)] overflow-hidden w-fit">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={[
              'relative px-5 py-2.5 text-sm font-medium transition-all',
              tab === id
                ? 'bg-[var(--c-primary)] text-white'
                : 'bg-[var(--c-bg-soft)] text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
            ].join(' ')}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg)] p-5">
        {tab === 'carreras' && <CarrerasTab />}
        {tab === 'ciclos'   && <CiclosTab />}
        {tab === 'cursos'   && <CursosTab />}
        {tab === 'grupos'   && <GruposTab />}
      </div>
    </div>
  );
}
