import { useEffect, useRef, useState } from 'react';
import {
  getAllUsers, searchUsers, updateUserRole, updateUserStatus, deleteUser,
  getUserStats, requestAdminPasswordChange, USERS_PAGE_SIZE,
} from '../../admin-institucional/services/adminService';
import type { AdminUser, RolUsuario, EstadoUsuario } from '../../admin-institucional/types';
import { SearchIcon, TrashIcon, RefreshIcon, UsersIcon, KeyIcon, EyeIcon, XIcon, AlertTriangleIcon } from '../../../shared/components/Icon';
import { useSession } from '../../../app/providers/SessionProvider';

// Maps DB values to human-readable display labels
const ROL_LABEL: Record<string, string> = {
  Alumno:        'Alumno',
  Docente:       'Docente',
  Administrador: 'Admin Universitario',
  Soporte:       'Soporte Técnico',
};
// Maps display labels back to DB values
const LABEL_TO_ROL: Record<string, string> = {
  Alumno:              'Alumno',
  Docente:             'Docente',
  'Admin Universitario': 'Administrador',
  'Soporte Técnico':     'Soporte',
};

const ROLES_DB: RolUsuario[] = ['Alumno', 'Docente', 'Administrador', 'Soporte'];
const ESTADOS: (EstadoUsuario | 'Todos')[] = ['Todos', 'Activo', 'Suspendido', 'Pendiente', 'Eliminado'];


function PageSpinner() {
  return (
    <div className="flex h-64 items-center justify-center">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
    </div>
  );
}

function UserDetailModal({ user, onClose, isSuper }: { user: AdminUser; onClose: () => void; isSuper: boolean }) {
  const [requesting, setRequesting] = useState(false);
  const [requestDone, setRequestDone] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);

  const handlePasswordChangeRequest = async () => {
    setRequesting(true);
    setRequestError(null);
    try {
      await requestAdminPasswordChange(user.institutional_email);
      setRequestDone(true);
    } catch (e) {
      setRequestError(e instanceof Error ? e.message : 'No se pudo enviar la solicitud');
    } finally {
      setRequesting(false);
    }
  };

  return (
    <div className="uc-modal-backdrop" onClick={onClose}>
      <div className="uc-modal-panel w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
          <h3 className="text-base font-semibold">Detalle de usuario</h3>
          <button onClick={onClose} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]">
            <XIcon size={16} />
          </button>
        </div>
        <div className="space-y-4 p-5">
          <div className="space-y-2">
            <Row label="Nombre" value={user.nombre} />
            <Row label="Email" value={user.institutional_email} />
            <Row label="Rol" value={ROL_LABEL[user.rol] ?? user.rol} />
            <Row label="Estado" value={user.estado} />
            <Row label="Verificado" value={user.email_verified_at ? new Date(user.email_verified_at).toLocaleDateString('es-PE') : 'No'} />
            <Row label="Creado" value={new Date(user.created_at).toLocaleDateString('es-PE')} />
          </div>

          {isSuper && (
            <div className="border-t border-[var(--c-border)] pt-4 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">Acciones Super Admin</p>
              {requestDone ? (
                <p className="rounded bg-[var(--c-success)]/15 px-3 py-2 text-sm text-[var(--c-success)]">
                  ✓ Se envió el correo de aprobación al usuario.
                </p>
              ) : (
                <>
                  <button
                    onClick={handlePasswordChangeRequest}
                    disabled={requesting}
                    className="flex w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] border border-[var(--c-border)] py-2 text-sm text-[var(--c-text-muted)] transition-colors hover:border-[var(--c-primary)] hover:text-[var(--c-primary)] disabled:opacity-50"
                  >
                    <KeyIcon size={14} />
                    {requesting ? 'Enviando…' : 'Solicitar cambio de contraseña'}
                  </button>
                  {requestError && (
                    <p className="rounded bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">{requestError}</p>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-[var(--c-text-subtle)]">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}

function DeleteConfirmModal({
  user,
  onClose,
  onConfirm,
  deleting,
  error,
}: {
  user: AdminUser;
  onClose: () => void;
  onConfirm: () => void;
  deleting: boolean;
  error: string | null;
}) {
  const [typed, setTyped] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const match = typed.trim() === user.institutional_email;

  useEffect(() => { inputRef.current?.focus(); }, []);

  return (
    <div className="uc-modal-backdrop" onClick={onClose}>
      <div
        className="uc-modal-panel w-full max-w-md border-[var(--c-danger)]/30"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header rojo */}
        <div className="flex items-center gap-3 border-b border-[var(--c-danger)]/20 bg-[var(--c-danger-soft)] px-5 py-4">
          <AlertTriangleIcon size={18} className="text-[var(--c-danger)]" />
          <h3 className="text-base font-semibold text-[var(--c-danger)]">Eliminar usuario definitivamente</h3>
          <button onClick={onClose} className="ml-auto rounded p-1 text-[var(--c-danger)]/60 hover:text-[var(--c-danger)]">
            <XIcon size={16} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Advertencia */}
          <div className="rounded-[var(--radius-sm)] border border-[var(--c-danger)]/20 bg-[var(--c-danger-soft)] px-4 py-3 text-sm text-[var(--c-danger)]">
            <p className="font-semibold">⚠ Esta acción es irreversible</p>
            <p className="mt-1 text-xs opacity-80">
              Se eliminará <strong>{user.nombre}</strong> y todos sus datos — mensajes, membresías, conversaciones y su cuenta de acceso. No se puede deshacer.
            </p>
          </div>

          {/* Datos del usuario */}
          <div className="rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-4 py-3 text-sm space-y-1">
            <Row label="Nombre" value={user.nombre} />
            <Row label="Email" value={user.institutional_email} />
            <Row label="Rol" value={user.rol} />
          </div>

          {/* Confirmación por email */}
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Escribe el email del usuario para confirmar
            </label>
            <input
              ref={inputRef}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={user.institutional_email}
              className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-danger)] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">{error}</p>
          )}

          <div className="flex justify-end gap-2 border-t border-[var(--c-border)] pt-4">
            <button
              onClick={onClose}
              disabled={deleting}
              className="rounded-[var(--radius-sm)] border border-[var(--c-border)] px-4 py-2 text-sm text-[var(--c-text-muted)] hover:text-[var(--c-text)] disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              onClick={onConfirm}
              disabled={!match || deleting}
              className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--c-danger)] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <TrashIcon size={14} />
              {deleting ? 'Eliminando…' : 'Eliminar definitivamente'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminUsersPage() {
  const { nivelAdmin } = useSession();
  const isSuper = nivelAdmin === 'general';

  const [users, setUsers]   = useState<AdminUser[]>([]);
  const [total, setTotal]   = useState(0);
  const [page,  setPage]    = useState(0);
  const [stats, setStats]   = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [filterRol,    setFilterRol]    = useState<string>('Todos');
  const [filterEstado, setFilterEstado] = useState<string>('Todos');
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [detailUser,   setDetailUser]   = useState<AdminUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);
  const [deleting,   setDeleting]   = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE));

  const load = async (p = page, showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const isFiltered = search || filterRol !== 'Todos' || filterEstado !== 'Todos';
      const [result, s] = await Promise.all([
        isFiltered
          ? searchUsers(search, filterRol !== 'Todos' ? filterRol : undefined, filterEstado !== 'Todos' ? filterEstado : undefined, p)
          : getAllUsers(p),
        getUserStats(),
      ]);
      setUsers(result.users);
      setTotal(result.total);
      setStats(s);
    } catch {
      setUsers([]);
      setTotal(0);
      setStats({});
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  // Resetear a página 0 al cambiar filtros
  useEffect(() => {
    setPage(0);
    load(0);
  }, [search, filterRol, filterEstado]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cargar al cambiar de página
  useEffect(() => { load(page); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRolChange = async (userId: string, displayLabel: string) => {
    const dbVal = LABEL_TO_ROL[displayLabel] ?? displayLabel;
    setSaveError(null);
    setUsers((current) => current.map((currentUser) => (
      currentUser.id === userId ? { ...currentUser, rol: dbVal as RolUsuario } : currentUser
    )));
    setSaving(userId + '_rol');
    try {
      await updateUserRole(userId, dbVal);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No se pudo actualizar el rol.');
    } finally {
      await load(page, false);
      setSaving(null);
    }
  };

  const handleEstadoChange = async (userId: string, estado: string) => {
    setSaveError(null);
    setUsers((current) => current.map((currentUser) => (
      currentUser.id === userId ? { ...currentUser, estado: estado as EstadoUsuario } : currentUser
    )));
    setSaving(userId + '_estado');
    try {
      const { error } = await updateUserStatus(userId, estado);
      if (error) throw new Error(error.message ?? 'No se pudo actualizar el estado.');
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No se pudo actualizar el estado.');
    } finally {
      await load(page, false);
      setSaving(null);
    }
  };

  const openDelete = (user: AdminUser) => {
    setDeleteTarget(user);
    setDeleteError(null);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteUser(deleteTarget.id);
      setDeleteTarget(null);
      load(page);
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Error al eliminar usuario');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8 flex items-end justify-between border-b border-[var(--c-border)] pb-5">
        <div>
          <h1 className="text-[1.6rem] font-bold tracking-tight text-[var(--c-text)]">Usuarios</h1>
          <p className="mt-1 text-sm text-[var(--c-text-muted)]">
            {isSuper ? 'Gestión completa de cuentas — Super Admin' : 'Gestión de cuentas universitarias'}
          </p>
        </div>
        <button
          onClick={() => load(page)}
          className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-[var(--c-text-muted)] shadow-[0_1px_2px_rgba(0,0,0,0.05)] transition-all hover:border-[var(--c-primary)] hover:text-[var(--c-primary)]"
        >
          <RefreshIcon size={12} /> Actualizar
        </button>
      </div>

      {/* Stat pills */}
      <div className="mb-5 flex flex-wrap gap-2">
        {[
          { label: 'Total',       val: stats.total,        icon: UsersIcon },
          { label: 'Activos',     val: stats.activos,      color: 'text-[var(--c-success)]' },
          { label: 'Suspendidos', val: stats.suspendidos,  color: 'text-[var(--c-danger)]' },
          { label: 'Docentes',    val: stats.docentes,     color: 'text-[var(--c-secondary)]' },
          { label: 'Alumnos',     val: stats.alumnos,      color: 'text-[var(--c-primary)]' },
          { label: 'Verificados', val: stats.verificados,  color: 'text-[var(--c-text-muted)]' },
        ].map(({ label, val, color = '' }) => (
          <div key={label} className="flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-3 py-1.5 text-xs">
            <span className="text-[var(--c-text-subtle)]">{label}</span>
            <span className={`font-bold ${color}`}>{val ?? '—'}</span>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <SearchIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--c-text-subtle)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre o email…"
            className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] pl-8 pr-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
          />
        </div>
        <select
          value={filterRol}
          onChange={(e) => setFilterRol(e.target.value)}
          className="h-9 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
        >
          <option value="Todos">Todos los roles</option>
          {ROLES_DB.map((r) => <option key={r} value={r}>{ROL_LABEL[r]}</option>)}
        </select>
        <select
          value={filterEstado}
          onChange={(e) => setFilterEstado(e.target.value)}
          className="h-9 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
        >
          {ESTADOS.map((e) => <option key={e} value={e}>{e === 'Todos' ? 'Todos los estados' : e}</option>)}
        </select>
      </div>

      {saveError && (
        <div role="alert" className="mb-4 flex items-center justify-between rounded-[var(--radius-sm)] border border-[var(--c-danger)]/30 bg-[var(--c-danger-soft)] px-4 py-2 text-xs text-[var(--c-danger)]">
          <span>{saveError}</span>
          <button type="button" onClick={() => setSaveError(null)} className="rounded p-1 hover:bg-black/5" aria-label="Cerrar error">
            <XIcon size={13} />
          </button>
        </div>
      )}

      {/* Table */}
      {loading ? <PageSpinner /> : (
        <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)]">
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-left text-[10px] font-bold uppercase tracking-widest"
                style={{ background: '#1a2535', color: '#94a3b8' }}
              >
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Rol</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Creado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--c-border)] bg-[var(--c-bg-soft)]">
              {users.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-[var(--c-text-subtle)]">
                    No se encontraron usuarios.
                  </td>
                </tr>
              )}
              {users.map((u) => (
                <tr key={u.id} className="transition-colors hover:bg-[var(--c-bg-raised)]">
                  <td className="px-4 py-3 font-medium">{u.nombre}</td>
                  <td className="px-4 py-3 text-[var(--c-text-muted)]">{u.institutional_email}</td>
                  <td className="px-4 py-3">
                    <select
                      value={ROL_LABEL[u.rol] ?? u.rol}
                      disabled={saving === u.id + '_rol'}
                      onChange={(e) => handleRolChange(u.id, e.target.value)}
                      className="rounded border border-[var(--c-border)] bg-[var(--field-bg)] px-1.5 py-0.5 text-xs focus:outline-none"
                    >
                      <option value="Alumno">Alumno</option>
                      <option value="Docente">Docente</option>
                      <option value="Admin Universitario">Admin Universitario</option>
                      <option value="Soporte Técnico">Soporte Técnico</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.estado}
                      disabled={saving === u.id + '_estado'}
                      onChange={(e) => handleEstadoChange(u.id, e.target.value)}
                      className="rounded border border-[var(--c-border)] bg-[var(--field-bg)] px-1.5 py-0.5 text-xs focus:outline-none"
                    >
                      {(['Activo', 'Suspendido', 'Pendiente', 'Eliminado'] as EstadoUsuario[]).map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-[var(--c-text-subtle)]">
                    {new Date(u.created_at).toLocaleDateString('es-PE')}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1">
                    <button
                      onClick={() => setDetailUser(u)}
                      className="rounded p-1.5 text-[var(--c-text-subtle)] transition-colors hover:bg-[var(--c-primary-soft)] hover:text-[var(--c-primary)]"
                      title="Ver detalle"
                    >
                      <EyeIcon size={14} />
                    </button>
                    {isSuper && (
                      <button
                        onClick={() => openDelete(u)}
                        className="rounded p-1.5 text-[var(--c-text-subtle)] transition-colors hover:bg-[var(--c-danger-soft)] hover:text-[var(--c-danger)]"
                        title="Eliminar usuario definitivamente"
                      >
                        <TrashIcon size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {/* Footer con info + controles de paginación */}
          <div className="flex items-center justify-between border-t border-[var(--c-border)] bg-[var(--c-bg-soft)] px-4 py-2">
            <span className="text-xs text-[var(--c-text-subtle)]">
              {total === 0
                ? 'Sin resultados'
                : `Mostrando ${page * USERS_PAGE_SIZE + 1}–${Math.min((page + 1) * USERS_PAGE_SIZE, total)} de ${total} usuario${total !== 1 ? 's' : ''}`}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0 || loading}
                  className="rounded px-2 py-1 text-xs text-[var(--c-text-muted)] transition-colors hover:bg-[var(--c-bg-raised)] disabled:opacity-30"
                >
                  ← Anterior
                </button>
                {Array.from({ length: totalPages }, (_, i) => i)
                  .filter((i) => i === 0 || i === totalPages - 1 || Math.abs(i - page) <= 1)
                  .reduce<(number | '...')[]>((acc, i, idx, arr) => {
                    if (idx > 0 && i - (arr[idx - 1] as number) > 1) acc.push('...');
                    acc.push(i);
                    return acc;
                  }, [])
                  .map((item, idx) =>
                    item === '...'
                      ? <span key={`e${idx}`} className="px-1 text-xs text-[var(--c-text-subtle)]">…</span>
                      : (
                        <button
                          key={item}
                          onClick={() => setPage(item as number)}
                          disabled={loading}
                          className={[
                            'min-w-[28px] rounded px-2 py-1 text-xs transition-colors disabled:opacity-50',
                            item === page
                              ? 'bg-[var(--c-primary)] text-white'
                              : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]',
                          ].join(' ')}
                        >
                          {(item as number) + 1}
                        </button>
                      ),
                  )}
                <button
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={page >= totalPages - 1 || loading}
                  className="rounded px-2 py-1 text-xs text-[var(--c-text-muted)] transition-colors hover:bg-[var(--c-bg-raised)] disabled:opacity-30"
                >
                  Siguiente →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {detailUser && (
        <UserDetailModal user={detailUser} onClose={() => setDetailUser(null)} isSuper={isSuper} />
      )}

      {deleteTarget && (
        <DeleteConfirmModal
          user={deleteTarget}
          onClose={() => { setDeleteTarget(null); setDeleteError(null); }}
          onConfirm={handleDelete}
          deleting={deleting}
          error={deleteError}
        />
      )}
    </div>
  );
}
