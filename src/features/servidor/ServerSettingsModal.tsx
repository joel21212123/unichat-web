import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import {
  AlertTriangleIcon, CheckIcon, CopyIcon, PlusIcon, TrashIcon, XIcon,
} from '../../shared/components/Icon';
import {
  archiveEspacio, buildServerInviteUrl, deleteInvitacionEspacio,
  listInvitacionesEspacio, updateEspacio, updateInvitacionEspacio,
  type Espacio, type InvitacionEspacio,
} from './service';
import { CreateInviteModal } from './CreateInviteModal';

const COLOR_PALETTE = [
  '#6c8ef5', '#f56c6c', '#6cf5a1', '#f5d46c',
  '#b06cf5', '#f56cb0', '#6cccf5', '#f5a06c',
  '#6c6cf5', '#8cf56c', '#f56c9a', '#a0a0a0',
];

type Tab = 'general' | 'invites';

interface Props {
  espacio: Espacio;
  canManage: boolean;
  onUpdated: (espacio: Espacio) => void;
  onClose: () => void;
}

export function ServerSettingsModal({ espacio, canManage, onUpdated, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('general');

  return (
    <div className="uc-modal-backdrop" onClick={onClose}>
      <div className="uc-modal-panel w-full max-w-lg max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
          <div>
            <h3 className="text-base font-semibold">{espacio.nombre}</h3>
            <p className="text-xs text-[var(--c-text-subtle)]">Configuracion del servidor</p>
          </div>
          <button onClick={onClose} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]">
            <XIcon size={16} />
          </button>
        </div>

        <nav className="flex border-b border-[var(--c-border)] px-2">
          {([
            ['general', 'General'],
            ['invites', 'Invitaciones'],
          ] as [Tab, string][]).map(([t, label]) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={[
                'relative px-4 py-2.5 text-xs font-medium transition-colors',
                tab === t ? 'text-[var(--c-text)]' : 'text-[var(--c-text-muted)] hover:text-[var(--c-text)]',
              ].join(' ')}
            >
              {label}
              {tab === t && (
                <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-[var(--c-primary)]" />
              )}
            </button>
          ))}
        </nav>

        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'general' && (
            <GeneralTab
              espacio={espacio}
              canManage={canManage}
              onUpdated={onUpdated}
              onClose={onClose}
            />
          )}
          {tab === 'invites' && <InvitesTab espacioId={espacio.id} canManage={canManage} />}
        </div>

        <div className="flex justify-end border-t border-[var(--c-border)] px-5 py-4">
          <button onClick={onClose} className="rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}

function GeneralTab({
  espacio, canManage, onUpdated, onClose,
}: {
  espacio: Espacio;
  canManage: boolean;
  onUpdated: (espacio: Espacio) => void;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [nombre, setNombre] = useState(espacio.nombre);
  const [descripcion, setDescripcion] = useState(espacio.descripcion ?? '');
  const [iconoTexto, setIconoTexto] = useState(espacio.iconoTexto ?? '');
  const [colorHex, setColorHex] = useState(espacio.colorHex ?? COLOR_PALETTE[0]);
  const [privacidad, setPrivacidad] = useState<'abierto' | 'privado'>(espacio.privacidad ?? 'abierto');
  const [confirmName, setConfirmName] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setNombre(espacio.nombre);
    setDescripcion(espacio.descripcion ?? '');
    setIconoTexto(espacio.iconoTexto ?? '');
    setColorHex(espacio.colorHex ?? COLOR_PALETTE[0]);
    setPrivacidad(espacio.privacidad ?? 'abierto');
    setConfirmName('');
    setError(null);
    setSuccess(null);
  }, [espacio]);

  const iconPreview = useMemo(() => {
    const value = iconoTexto.trim() || nombre.trim().slice(0, 2).toUpperCase() || 'SV';
    return value.slice(0, 2).toUpperCase();
  }, [iconoTexto, nombre]);

  const canSave = canManage && nombre.trim().length >= 2 && !saving;
  const canArchive = canManage && confirmName.trim() === espacio.nombre && !deleting;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await updateEspacio(espacio.id, {
        nombre,
        descripcion,
        iconoTexto: iconPreview,
        colorHex,
        privacidad,
      });
      onUpdated(updated);
      setSuccess('Servidor actualizado.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo actualizar el servidor');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!canArchive) return;
    if (!window.confirm('Eliminar este servidor? Se ocultara para sus miembros, pero los datos quedan archivados.')) return;
    setDeleting(true);
    setError(null);
    try {
      await archiveEspacio(espacio.id);
      onClose();
      navigate('/app/servidores', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo eliminar el servidor');
      setDeleting(false);
    }
  };

  if (!canManage) {
    return (
      <div className="rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-4 text-sm text-[var(--c-text-muted)]">
        Solo el propietario o un admin de este servidor puede editarlo o eliminarlo.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="flex gap-2 rounded-md border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">
          <AlertTriangleIcon size={14} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex gap-2 rounded-md border border-[var(--c-success,#34d399)]/30 bg-[var(--c-success,#34d399)]/10 px-3 py-2 text-xs text-[var(--c-success,#34d399)]">
          <CheckIcon size={14} className="mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <div className="flex items-center gap-4">
        <span
          className="flex h-16 w-16 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-md"
          style={{ background: `linear-gradient(135deg, ${colorHex}, color-mix(in oklch, ${colorHex} 50%, #000))` }}
        >
          {iconPreview}
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold">{nombre.trim() || espacio.nombre}</p>
          <p className="text-xs text-[var(--c-text-subtle)]">
            {privacidad === 'abierto' ? 'Abierto con enlace' : 'Solo por invitacion'}
          </p>
        </div>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
          Nombre del servidor
        </span>
        <input
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={50}
          className="h-10 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
          Descripcion
        </span>
        <input
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          maxLength={200}
          placeholder="De que trata este servidor?"
          className="h-10 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
            Icono
          </span>
          <input
            value={iconoTexto}
            onChange={(e) => setIconoTexto(e.target.value.slice(0, 2).toUpperCase())}
            maxLength={2}
            className="h-10 w-20 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-center text-lg font-bold focus:border-[var(--c-primary)] focus:outline-none"
          />
        </label>

        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
            Color
          </p>
          <div className="flex flex-wrap gap-2">
            {COLOR_PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColorHex(c)}
                className="flex h-8 w-8 items-center justify-center rounded-lg transition-transform hover:scale-105"
                style={{ background: c }}
                aria-label={`Color ${c}`}
              >
                {colorHex === c && <CheckIcon size={14} className="text-white drop-shadow-md" />}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
          Privacidad
        </p>
        <div className="grid grid-cols-2 gap-2">
          {(['abierto', 'privado'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPrivacidad(p)}
              className={[
                'rounded-[var(--radius-md)] border px-3 py-2.5 text-left transition-colors',
                privacidad === p
                  ? 'border-[var(--c-primary)] bg-[var(--c-primary-soft)]'
                  : 'border-[var(--c-border)] hover:bg-[var(--c-bg-raised)]',
              ].join(' ')}
            >
              <p className="text-sm font-medium">{p === 'abierto' ? 'Abierto' : 'Privado'}</p>
              <p className="text-[10px] text-[var(--c-text-subtle)]">
                {p === 'abierto' ? 'Invitacion por link' : 'Solo invitados'}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <Button size="sm" loading={saving} disabled={!canSave} onClick={handleSave}>
          Guardar cambios
        </Button>
      </div>

      <div className="rounded-[var(--radius-md)] border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)]/40 p-4">
        <div className="mb-3 flex items-center gap-2 text-[var(--c-danger)]">
          <TrashIcon size={15} />
          <p className="text-sm font-semibold">Eliminar servidor</p>
        </div>
        <p className="mb-3 text-xs text-[var(--c-text-muted)]">
          El servidor se archivara y dejara de aparecer para sus miembros. Los mensajes y canales no se borran fisicamente.
        </p>
        <input
          value={confirmName}
          onChange={(e) => setConfirmName(e.target.value)}
          placeholder={`Escribe "${espacio.nombre}"`}
          className="mb-3 h-10 w-full rounded-[var(--radius-sm)] border border-[var(--c-danger)]/30 bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-danger)] focus:outline-none"
        />
        <Button variant="danger" size="sm" loading={deleting} disabled={!canArchive} onClick={handleArchive} leading={<TrashIcon size={13} />}>
          Eliminar servidor
        </Button>
      </div>
    </div>
  );
}

function InvitesTab({ espacioId, canManage }: { espacioId: string; canManage: boolean }) {
  const [invites, setInvites] = useState<InvitacionEspacio[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    listInvitacionesEspacio(espacioId)
      .then(setInvites)
      .catch((e) => setError(e instanceof Error ? e.message : 'No se pudieron cargar las invitaciones'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [espacioId]);

  const toggleActivo = async (inv: InvitacionEspacio) => {
    if (!canManage) return;
    setBusy(inv.id);
    setError(null);
    try {
      await updateInvitacionEspacio(inv.id, { activo: !inv.activo });
      setInvites((prev) => prev.map((i) => (i.id === inv.id ? { ...i, activo: !i.activo } : i)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo actualizar la invitacion');
    } finally {
      setBusy(null);
    }
  };

  const doDelete = async (inv: InvitacionEspacio) => {
    if (!canManage || !window.confirm('Eliminar esta invitacion?')) return;
    setBusy(inv.id);
    setError(null);
    try {
      await deleteInvitacionEspacio(inv.id);
      setInvites((prev) => prev.filter((i) => i.id !== inv.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo eliminar la invitacion');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
          Invitaciones activas - {invites.length}
        </p>
        {canManage && (
          <button
            onClick={() => setCreateOpen(true)}
            className="flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
          >
            <PlusIcon size={11} /> Nueva
          </button>
        )}
      </div>

      {!canManage && (
        <div className="mb-3 rounded-md border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-3 py-2 text-xs text-[var(--c-text-muted)]">
          Solo el propietario o admin del servidor puede administrar invitaciones.
        </div>
      )}

      {error && (
        <div className="mb-3 rounded-md border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-md bg-[var(--c-bg-raised)]/60" />
          ))}
        </div>
      ) : invites.length === 0 ? (
        <p className="py-8 text-center text-xs text-[var(--c-text-subtle)]">
          No hay invitaciones. Crea la primera.
        </p>
      ) : (
        <div className="space-y-2">
          {invites.map((inv) => (
            <InviteRow
              key={inv.id}
              invite={inv}
              busy={busy === inv.id}
              canManage={canManage}
              onToggle={() => toggleActivo(inv)}
              onDelete={() => doDelete(inv)}
            />
          ))}
        </div>
      )}

      {createOpen && (
        <CreateInviteModal
          espacioId={espacioId}
          onCreated={load}
          onClose={() => setCreateOpen(false)}
        />
      )}
    </div>
  );
}

function InviteRow({
  invite, busy, canManage, onToggle, onDelete,
}: {
  invite: InvitacionEspacio;
  busy: boolean;
  canManage: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const handleCopy = () => {
    navigator.clipboard.writeText(buildServerInviteUrl(invite.codigo));
  };

  const statusLabel = !invite.activo
    ? 'Desactivada'
    : invite.expiraEn && new Date(invite.expiraEn) < new Date()
      ? 'Expirada'
      : 'Activa';

  const statusColor = !invite.activo
    ? 'text-[var(--c-text-subtle)]'
    : statusLabel === 'Expirada'
      ? 'text-[var(--c-danger)]'
      : 'text-[var(--c-success,#34d399)]';

  const usageText = invite.usosMaximos
    ? `${invite.usosActuales} / ${invite.usosMaximos} usos`
    : `${invite.usosActuales} / sin limite`;

  const expiryText = !invite.expiraEn
    ? 'No expira'
    : new Date(invite.expiraEn) < new Date()
      ? 'Expirada'
      : `Expira ${new Date(invite.expiraEn).toLocaleDateString()}`;

  return (
    <div className={[
      'flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--c-border)] px-4 py-3 transition-opacity',
      busy ? 'opacity-50' : '',
    ].join(' ')}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <code className="text-sm font-bold tracking-wider text-[var(--c-primary)]">{invite.codigo}</code>
          <span className={`text-[10px] font-medium ${statusColor}`}>{statusLabel}</span>
        </div>
        <div className="mt-1 flex items-center gap-3 text-[10px] text-[var(--c-text-subtle)]">
          <span>{usageText}</span>
          <span>-</span>
          <span>{expiryText}</span>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={handleCopy}
          title="Copiar link"
          className="flex h-7 w-7 items-center justify-center rounded text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]"
        >
          <CopyIcon size={13} />
        </button>
        {canManage && (
          <>
            <button
              onClick={onToggle}
              disabled={busy}
              title={invite.activo ? 'Desactivar' : 'Activar'}
              className={[
                'flex h-7 items-center rounded px-2 text-[10px] font-medium transition-colors',
                invite.activo
                  ? 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]'
                  : 'text-[var(--c-success,#34d399)] hover:bg-[var(--c-bg-raised)]',
              ].join(' ')}
            >
              {invite.activo ? 'Desactivar' : 'Activar'}
            </button>
            <button
              onClick={onDelete}
              disabled={busy}
              className="flex h-7 w-7 items-center justify-center rounded text-[var(--c-danger)] hover:bg-[var(--c-danger-soft)]"
            >
              <XIcon size={13} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
