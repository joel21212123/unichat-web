import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '../../../shared/components/Avatar';
import { Button } from '../../../shared/components/Button';
import {
  XIcon, CopyIcon, CheckIcon, LinkIcon,
  EditIcon, RefreshIcon, TrashIcon, UsersIcon, ToggleOnIcon, ToggleOffIcon,
} from '../../../shared/components/Icon';
import {
  getChannelInfo, listChannelMembers, kickMember,
  leaveChannel, deleteChannel, updateChannelTitle, regenerateInviteCode,
  setInviteActivo, buildInviteUrl,
} from '../service';
import type { ChannelInfo, ChannelMember } from '../service';

interface Props {
  conversacionId: string;
  userId: string;
  onClose: () => void;
  /** Llamado cuando el usuario sale o el canal es eliminado */
  onLeft: () => void;
}

type Tab = 'miembros' | 'invitacion';

export function ChannelSettingsModal({ conversacionId, userId, onClose, onLeft }: Props) {
  const navigate = useNavigate();
  const [tab,        setTab]        = useState<Tab>('miembros');
  const [info,       setInfo]       = useState<ChannelInfo | null>(null);
  const [members,    setMembers]    = useState<ChannelMember[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [copied,     setCopied]     = useState(false);
  const [busy,       setBusy]       = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [error,      setError]      = useState<string | null>(null);

  const isCreator = userId === info?.creadoPor;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const i = await getChannelInfo(conversacionId);
    setInfo(i);
    if (i) {
      const freshMembers = await listChannelMembers(conversacionId, i.creadoPor);
      setMembers(freshMembers);
    }
    setLoading(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversacionId]);

  useEffect(() => { void load(); }, [load]);

  // ─── Acciones ──────────────────────────────────────────────────────────

  const handleCopy = async () => {
    if (!info) return;
    try {
      await navigator.clipboard.writeText(buildInviteUrl(info.inviteCode));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('No se pudo copiar el link.');
    }
  };

  const handleRegen = async () => {
    if (!info) return;
    setBusy('regen');
    setError(null);
    try {
      const code = await regenerateInviteCode(conversacionId);
      setInfo((prev) => prev ? { ...prev, inviteCode: code } : prev);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo regenerar el codigo.');
    } finally { setBusy(null); }
  };

  const handleToggleInvite = async () => {
    if (!info) return;
    const next = !info.inviteActivo;
    setBusy('invite');
    setError(null);
    try {
      await setInviteActivo(conversacionId, next);
      setInfo((prev) => prev ? { ...prev, inviteActivo: next } : prev);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo actualizar la invitacion.');
    } finally { setBusy(null); }
  };

  const handleKick = async (memberId: string) => {
    setBusy(memberId);
    setError(null);
    try {
      await kickMember(conversacionId, memberId);
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      setInfo((prev) => prev ? { ...prev, memberCount: prev.memberCount - 1 } : prev);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo expulsar al miembro.');
    } finally { setBusy(null); }
  };

  const handleLeave = async () => {
    setBusy('leave');
    setError(null);
    try {
      await leaveChannel(userId, conversacionId);
      onLeft();
      onClose();
      navigate('/app/chats');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo salir del canal.');
    } finally { setBusy(null); }
  };

  const handleDelete = async () => {
    setBusy('delete');
    setError(null);
    try {
      await deleteChannel(conversacionId);
      onLeft();
      onClose();
      navigate('/app/chats');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo eliminar el canal.');
    } finally { setBusy(null); }
  };

  const handleEditTitle = () => {
    if (!info) return;
    setTitleDraft(info.titulo);
    setEditingTitle(true);
  };

  const handleSaveTitle = async () => {
    const cleanTitle = titleDraft.trim();
    if (!info || !cleanTitle || cleanTitle === info.titulo) {
      setEditingTitle(false);
      return;
    }
    setBusy('title');
    setError(null);
    try {
      await updateChannelTitle(conversacionId, cleanTitle);
      setInfo((prev) => prev ? { ...prev, titulo: cleanTitle } : prev);
      setEditingTitle(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cambiar el nombre del canal.');
    } finally { setBusy(null); }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex w-full max-w-lg flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-2xl"
        style={{ maxHeight: '90vh' }}>

        {/* ── Header ── */}
        <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
          <div className="min-w-0 flex-1">
            {editingTitle ? (
              <div className="flex items-center gap-2 pr-3">
                <input
                  autoFocus
                  value={titleDraft}
                  maxLength={50}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSaveTitle();
                    if (e.key === 'Escape') setEditingTitle(false);
                  }}
                  className="h-8 min-w-0 flex-1 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--field-bg)] px-2.5 text-sm focus:border-[var(--c-primary)] focus:outline-none"
                />
                <Button size="sm" loading={busy === 'title'} disabled={!titleDraft.trim()} onClick={handleSaveTitle}>
                  Guardar
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h2 className="truncate text-sm font-semibold">{info?.titulo ?? 'Ajustes del canal'}</h2>
                {isCreator && info && (
                  <button
                    onClick={handleEditTitle}
                    title="Editar nombre del canal"
                    className="rounded p-1 text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-primary)]"
                  >
                    <EditIcon size={12} />
                  </button>
                )}
              </div>
            )}
            <p className="text-[11px] text-[var(--c-text-subtle)]">
              {info?.memberCount ?? '—'} miembro{info?.memberCount !== 1 ? 's' : ''}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)] transition-colors"
          >
            <XIcon size={15} />
          </button>
        </div>

        {/* ── Tabs ── */}
        <div className="flex border-b border-[var(--c-border)] px-5">
          {(['miembros', 'invitacion'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={[
                'relative py-2.5 pr-4 text-xs font-medium capitalize transition-colors',
                tab === t ? 'text-[var(--c-text)]' : 'text-[var(--c-text-muted)] hover:text-[var(--c-text)]',
              ].join(' ')}
            >
              {t === 'miembros' ? (
                <span className="flex items-center gap-1.5"><UsersIcon size={13} />Miembros</span>
              ) : (
                <span className="flex items-center gap-1.5"><LinkIcon size={13} />Invitación</span>
              )}
              {tab === t && (
                <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[var(--c-primary)]" />
              )}
            </button>
          ))}
        </div>

        {/* ── Contenido ── */}
        <div className="flex-1 overflow-y-auto">

          {loading && (
            <div className="flex items-center justify-center py-12">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
            </div>
          )}

          {/* Tab: Miembros */}
          {!loading && tab === 'miembros' && (
            <ul className="divide-y divide-[var(--c-border)]">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-5 py-3">
                  <Avatar name={m.nombre} url={m.avatarUrl} size={36} />
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-medium">{m.nombre}</p>
                    <p className="truncate text-[11px] text-[var(--c-text-subtle)]">
                      {m.handle ? `@${m.handle}` : ''}
                      {m.isCreator && (
                        <span className="ml-1 inline-flex items-center rounded-full bg-[var(--c-primary-soft)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--c-primary)]">
                          ADMIN
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Creador puede expulsar a no-creadores */}
                  {isCreator && !m.isCreator && (
                    <button
                      onClick={() => handleKick(m.id)}
                      disabled={busy === m.id}
                      title="Expulsar del canal"
                      className="rounded-md p-1.5 text-[var(--c-text-subtle)] hover:bg-[var(--c-danger-soft)] hover:text-[var(--c-danger)] transition-colors disabled:opacity-50"
                    >
                      {busy === m.id
                        ? <span className="h-3.5 w-3.5 animate-spin rounded-full border border-current border-t-transparent block" />
                        : <XIcon size={13} />
                      }
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {/* Tab: Invitación */}
          {!loading && tab === 'invitacion' && info && (
            <div className="px-5 py-5 space-y-5">

              {/* Estado del link */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Link de invitación</p>
                  <p className="text-xs text-[var(--c-text-muted)]">
                    {info.inviteActivo ? 'Activo — cualquiera con el link puede unirse' : 'Desactivado — nadie nuevo puede unirse'}
                  </p>
                </div>
                {isCreator && (
                  <button
                    onClick={handleToggleInvite}
                    disabled={busy === 'invite'}
                    title={info.inviteActivo ? 'Desactivar link' : 'Activar link'}
                    className="text-[var(--c-primary)] transition-opacity hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {info.inviteActivo
                      ? <ToggleOnIcon size={28} />
                      : <ToggleOffIcon size={28} className="text-[var(--c-text-subtle)]" />
                    }
                  </button>
                )}
              </div>

              {/* Link display */}
              {info.inviteActivo && (
                <div className="rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg)] p-3">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                    URL de invitación
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="flex-1 truncate text-xs text-[var(--c-text-muted)]">
                      {buildInviteUrl(info.inviteCode)}
                    </span>
                    <button
                      onClick={handleCopy}
                      className={[
                        'flex-none flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors',
                        copied
                          ? 'text-[var(--c-success,#34d399)]'
                          : 'text-[var(--c-primary)] hover:bg-[var(--c-primary-soft)]',
                      ].join(' ')}
                    >
                      {copied ? <><CheckIcon size={12} /> ¡Copiado!</> : <><CopyIcon size={12} /> Copiar</>}
                    </button>
                  </div>
                </div>
              )}

              {/* Regenerar código */}
              {isCreator && info.inviteActivo && (
                <Button
                  variant="ghost"
                  size="sm"
                  loading={busy === 'regen'}
                  leading={<RefreshIcon size={13} />}
                  onClick={handleRegen}
                >
                  Regenerar código
                </Button>
              )}
            </div>
          )}

        </div>

        {/* ── Footer — acciones destructivas ── */}
        {error && (
          <div className="border-t border-[var(--c-danger)]/20 bg-[var(--c-danger-soft)] px-5 py-2 text-xs text-[var(--c-danger)]">
            {error}
          </div>
        )}

        {!loading && (
          <div className="flex items-center justify-between border-t border-[var(--c-border)] px-5 py-3">
            {isCreator ? (
              confirmDel ? (
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[var(--c-danger)]">¿Eliminar el canal para todos?</span>
                  <Button size="sm" variant="danger" loading={busy === 'delete'} onClick={handleDelete}>
                    Sí, eliminar
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirmDel(false)}>Cancelar</Button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmDel(true)}
                  className="flex items-center gap-1.5 text-xs text-[var(--c-danger)] hover:underline"
                >
                  <TrashIcon size={13} /> Eliminar canal
                </button>
              )
            ) : (
              <Button
                size="sm"
                variant="ghost"
                loading={busy === 'leave'}
                onClick={handleLeave}
                className="text-[var(--c-danger)]"
              >
                Salir del canal
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onClose}>Cerrar</Button>
          </div>
        )}
      </div>
    </div>
  );
}
