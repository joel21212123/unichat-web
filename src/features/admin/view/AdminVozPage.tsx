import { useEffect, useState } from 'react';
import {
  getVoiceChannels, updateChannelStatus, getVoiceChannelUsers,
  createVoiceChannel, updateVoiceChannel, deleteVoiceChannel, getEspacios,
} from '../../admin-institucional/services/adminService';
import type { CanalVozAdmin } from '../../admin-institucional/types';
import {
  MicIcon, ToggleOnIcon, ToggleOffIcon, EyeIcon, XIcon, RefreshIcon,
  PlusIcon, EditIcon, TrashIcon,
} from '../../../shared/components/Icon';
import { Button } from '../../../shared/components/Button';

type Espacio = { id: string; nombre: string; curso_id: string | null };

function Spinner() {
  return (
    <div className="flex h-48 items-center justify-center">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
    </div>
  );
}

const inputCls = "h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">{label}</span>
      {children}
    </label>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="uc-modal-backdrop" onClick={onClose}>
      <div className="uc-modal-panel w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
          <h3 className="text-base font-semibold">{title}</h3>
          <button onClick={onClose} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]"><XIcon size={16} /></button>
        </div>
        <div className="space-y-4 p-5">{children}</div>
      </div>
    </div>
  );
}

type ChannelForm = { nombre: string; descripcion: string; espacio_id: string; activo: boolean };
const emptyForm = (): ChannelForm => ({ nombre: '', descripcion: '', espacio_id: '', activo: true });

export function AdminVozPage() {
  const [channels, setChannels] = useState<CanalVozAdmin[]>([]);
  const [espacios, setEspacios] = useState<Espacio[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [participants, setParticipants] = useState<{ canal: CanalVozAdmin; users: any[] } | null>(null);
  const [participantsLoading, setParticipantsLoading] = useState(false);
  const [modal, setModal] = useState<'create' | CanalVozAdmin | null>(null);
  const [form, setForm] = useState<ChannelForm>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    Promise.all([getVoiceChannels(), getEspacios()])
      .then(([c, e]) => { setChannels(c); setEspacios(e); })
      .catch((e) => setError(e instanceof Error ? e.message : 'No se pudieron cargar los canales'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const openCreate = () => { setForm(emptyForm()); setModal('create'); };
  const openEdit = (c: CanalVozAdmin) => {
    setForm({ nombre: c.nombre, descripcion: '', espacio_id: c.espacio_id, activo: c.activo });
    setModal(c);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      if (modal === 'create') {
        await createVoiceChannel({ espacio_id: form.espacio_id, nombre: form.nombre, descripcion: form.descripcion });
      } else if (modal) {
        await updateVoiceChannel((modal as CanalVozAdmin).id, { nombre: form.nombre, descripcion: form.descripcion || undefined, activo: form.activo });
      }
      setModal(null); load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el canal');
    }
    finally { setSaving(false); }
  };

  const handleToggle = async (c: CanalVozAdmin) => {
    setToggling(c.id);
    setError(null);
    try {
      await updateChannelStatus(c.id, !c.activo);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo actualizar el canal');
    } finally {
      setToggling(null);
    }
  };

  const handleDelete = async (c: CanalVozAdmin) => {
    if (!window.confirm(`¿Eliminar el canal "${c.nombre}"? Esta acción no se puede deshacer.`)) return;
    setError(null);
    setDeleting(c.id);
    try {
      await deleteVoiceChannel(c.id);
      setChannels((prev) => prev.filter((item) => item.id !== c.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo eliminar el canal');
    } finally {
      setDeleting(null);
    }
  };

  const openParticipants = async (c: CanalVozAdmin) => {
    setParticipantsLoading(true);
    const users = await getVoiceChannelUsers(c.id);
    setParticipants({ canal: c, users });
    setParticipantsLoading(false);
  };

  const activeCount = channels.filter((c) => c.activo).length;

  return (
    <div className="p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Canales de Voz</h1>
          <p className="mt-0.5 text-sm text-[var(--c-text-muted)]">Gestión y monitoreo de canales de audio</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--c-border)] px-3 py-2 text-xs text-[var(--c-text-muted)] hover:border-[var(--c-primary)] hover:text-[var(--c-primary)]">
            <RefreshIcon size={12} /> Actualizar
          </button>
          <Button size="sm" leading={<PlusIcon size={13} />} onClick={openCreate}>Nuevo canal</Button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-3 text-sm text-[var(--c-danger)]">
          {error}
          <button onClick={() => setError(null)} className="ml-3 underline">Cerrar</button>
        </div>
      )}

      {/* Stats */}
      <div className="mb-5 flex gap-3">
        {[
          { label: 'Total', val: channels.length, color: '' },
          { label: 'Activos', val: activeCount, color: 'text-[var(--c-success)]' },
          { label: 'Inactivos', val: channels.length - activeCount, color: 'text-[var(--c-text-subtle)]' },
        ].map(({ label, val, color }) => (
          <div key={label} className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-3 py-2 text-xs">
            <MicIcon size={13} className="text-[var(--c-primary)]" />
            <span className="text-[var(--c-text-subtle)]">{label}</span>
            <span className={`font-bold ${color}`}>{val}</span>
          </div>
        ))}
      </div>

      {loading ? <Spinner /> : (
        <div className="space-y-2">
          {channels.length === 0 && (
            <div className="flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-dashed border-[var(--c-border)] py-16 text-center">
              <p className="text-3xl mb-2">🎙️</p>
              <p className="font-semibold">Sin canales de voz</p>
              <p className="mt-1 text-sm text-[var(--c-text-muted)]">Los canales se crean automáticamente con los cursos, o puedes crear uno manualmente.</p>
              <button onClick={openCreate} className="mt-4 flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90">
                <PlusIcon size={14} /> Crear canal
              </button>
            </div>
          )}
          {channels.map((c) => (
            <div key={c.id} className="group flex items-center gap-4 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-4 py-3 hover:border-[var(--c-primary)]/30 transition-colors">
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${c.activo ? 'bg-[var(--c-success)]/15' : 'bg-[var(--c-bg-raised)]'}`}>
                <MicIcon size={16} className={c.activo ? 'text-[var(--c-success)]' : 'text-[var(--c-text-subtle)]'} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-tight">{c.nombre}</p>
                <p className="text-xs text-[var(--c-text-subtle)]">
                  {c.espacio_nombre || 'Sin espacio'}{c.curso_nombre ? ` · ${c.curso_nombre}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${c.activo ? 'bg-[var(--c-success)]/15 text-[var(--c-success)]' : 'bg-[var(--c-bg-raised)] text-[var(--c-text-subtle)]'}`}>
                  {c.activo ? 'Activo' : 'Inactivo'}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => openParticipants(c)} title="Ver participantes" className="rounded p-1.5 text-[var(--c-text-subtle)] hover:bg-[var(--c-primary-soft)] hover:text-[var(--c-primary)]">
                  <EyeIcon size={14} />
                </button>
                <button onClick={() => openEdit(c)} title="Editar" className="rounded p-1.5 text-[var(--c-text-subtle)] hover:bg-[var(--c-primary-soft)] hover:text-[var(--c-primary)]">
                  <EditIcon size={14} />
                </button>
                <button
                  onClick={() => handleToggle(c)}
                  disabled={toggling === c.id}
                  title={c.activo ? 'Desactivar' : 'Activar'}
                  className={`rounded p-1.5 transition-colors disabled:opacity-50 ${c.activo ? 'text-[var(--c-success)] hover:bg-[var(--c-success)]/10' : 'text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)]'}`}
                >
                  {c.activo ? <ToggleOnIcon size={18} /> : <ToggleOffIcon size={18} />}
                </button>
                <button onClick={() => handleDelete(c)} disabled={deleting === c.id} title="Eliminar" className="rounded p-1.5 text-[var(--c-text-subtle)] hover:bg-[var(--c-danger-soft)] hover:text-[var(--c-danger)] disabled:opacity-50">
                  <TrashIcon size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      {modal !== null && (
        <Modal title={modal === 'create' ? 'Nuevo canal de voz' : `Editar — ${(modal as CanalVozAdmin).nombre}`} onClose={() => setModal(null)}>
          <Field label="Nombre del canal">
            <input className={inputCls} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej: sala-voz, estudio-general…" />
          </Field>
          <Field label="Descripción (opcional)">
            <input className={inputCls} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} placeholder="Descripción del canal" />
          </Field>
          {modal === 'create' && (
            <Field label="Espacio / Curso">
              <select className={inputCls} value={form.espacio_id} onChange={(e) => setForm({ ...form, espacio_id: e.target.value })}>
                <option value="">Seleccionar espacio…</option>
                {espacios.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
              </select>
            </Field>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} className="rounded" />
            Canal activo
          </label>
          <div className="flex justify-end gap-2 border-t border-[var(--c-border)] pt-4">
            <Button variant="ghost" size="sm" onClick={() => setModal(null)}>Cancelar</Button>
            <Button size="sm" loading={saving} onClick={handleSave} disabled={!form.nombre || (modal === 'create' && !form.espacio_id)}>
              {modal === 'create' ? 'Crear canal' : 'Guardar cambios'}
            </Button>
          </div>
        </Modal>
      )}

      {/* Participants panel */}
      {participants && (
        <div className="uc-modal-backdrop" onClick={() => setParticipants(null)}>
          <div className="uc-modal-panel w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
              <h3 className="text-base font-semibold">Participantes — {participants.canal.nombre}</h3>
              <button onClick={() => setParticipants(null)} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]"><XIcon size={16} /></button>
            </div>
            <div className="p-5">
              {participantsLoading ? (
                <div className="flex justify-center py-8"><span className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" /></div>
              ) : participants.users.length === 0 ? (
                <p className="text-center text-sm text-[var(--c-text-subtle)]">Canal vacío en este momento.</p>
              ) : (
                <ul className="divide-y divide-[var(--c-border)]">
                  {participants.users.map((u: any, i: number) => (
                    <li key={i} className="flex items-center justify-between py-2.5">
                      <span className="text-sm font-medium">{u.usuario?.nombre ?? 'Usuario'}</span>
                      <div className="flex items-center gap-2 text-[10px] text-[var(--c-text-subtle)]">
                        {u.muted && <span className="rounded bg-[var(--c-warning)]/15 px-1.5 py-0.5 text-[var(--c-warning)]">Silenciado</span>}
                        {u.deafened && <span className="rounded bg-[var(--c-danger-soft)] px-1.5 py-0.5 text-[var(--c-danger)]">Ensordecido</span>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
