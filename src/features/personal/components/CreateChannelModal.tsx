import { useState } from 'react';
import { Button } from '../../../shared/components/Button';
import {
  XIcon, HashIcon, LinkIcon, CopyIcon, CheckIcon,
} from '../../../shared/components/Icon';
import { buildInviteUrl, createPersonalChannel } from '../service';
import type { PersonalChannel } from '../service';

interface Props {
  userId: string;
  onCreated: (channel: PersonalChannel) => void;
  onClose: () => void;
}

/**
 * Modal de dos pasos:
 *  1. Formulario para nombrar el canal.
 *  2. Confirmación con el link de invitación listo para copiar.
 */
export function CreateChannelModal({ userId, onCreated, onClose }: Props) {
  const [titulo,   setTitulo]   = useState('');
  const [creating, setCreating] = useState(false);
  const [created,  setCreated]  = useState<PersonalChannel | null>(null);
  const [copied,   setCopied]   = useState(false);
  const [error,    setError]    = useState<string | null>(null);

  const handleCreate = async () => {
    if (!titulo.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const ch = await createPersonalChannel(userId, titulo.trim());
      setCreated(ch);
      onCreated(ch);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear el canal.');
    }
    finally { setCreating(false); }
  };

  const handleCopy = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(buildInviteUrl(created.inviteCode));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('No se pudo copiar el link.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-md overflow-hidden rounded-[var(--radius-xl)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-2xl">

        {/* ── Header ── */}
        <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
          <div className="flex items-center gap-2">
            <HashIcon size={17} className="text-[var(--c-primary)]" />
            <h2 className="text-sm font-semibold">
              {created ? 'Canal creado' : 'Crear canal personal'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)] transition-colors"
          >
            <XIcon size={15} />
          </button>
        </div>

        <div className="px-5 py-5">

          {/* ── Paso 1: nombre ── */}
          {!created && (
            <>
              <p className="mb-4 text-sm text-[var(--c-text-muted)]">
                Los canales personales son <strong className="text-[var(--c-text)]">privados</strong>.
                Solo quienes tengan tu link de invitación pueden unirse.
              </p>

              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                  Nombre del canal
                </span>
                <input
                  autoFocus
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !creating && handleCreate()}
                  placeholder="ej. Grupo de estudio, Viaje a Cancún…"
                  maxLength={50}
                  className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
                />
                <span className="mt-1 block text-right text-[10px] text-[var(--c-text-subtle)]">
                  {titulo.length}/50
                </span>
              </label>

              <div className="mt-5 flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={onClose}>Cancelar</Button>
                <Button
                  size="sm"
                  loading={creating}
                  disabled={!titulo.trim()}
                  onClick={handleCreate}
                >
                  Crear canal
                </Button>
              </div>

              {error && (
                <p className="mt-3 rounded-[var(--radius-md)] border border-[var(--c-danger)]/30 bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">
                  {error}
                </p>
              )}
            </>
          )}

          {/* ── Paso 2: confirmación + link ── */}
          {created && (
            <>
              {/* Banner del canal creado */}
              <div className="mb-5 flex items-center gap-3 rounded-[var(--radius-lg)] bg-[var(--c-primary-soft)] p-4">
                <div className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-[var(--c-primary)]/20">
                  <HashIcon size={20} className="text-[var(--c-primary)]" />
                </div>
                <div>
                  <p className="font-semibold">{created.titulo}</p>
                  <p className="text-xs text-[var(--c-text-muted)]">Canal personal · 1 miembro</p>
                </div>
              </div>

              {/* Link de invitación */}
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                Link de invitación
              </p>
              <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg)] px-3 py-2.5">
                <LinkIcon size={13} className="flex-none text-[var(--c-text-subtle)]" />
                <span className="flex-1 truncate text-xs text-[var(--c-text-muted)]">
                  {buildInviteUrl(created.inviteCode)}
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
                  {copied
                    ? <><CheckIcon size={12} /> ¡Copiado!</>
                    : <><CopyIcon size={12} /> Copiar</>
                  }
                </button>
              </div>

              <p className="mt-2 text-[11px] text-[var(--c-text-subtle)]">
                Comparte este link con quien quieras invitar. Puedes desactivarlo o regenerarlo después desde los ajustes del canal.
              </p>

              {error && (
                <p className="mt-3 rounded-[var(--radius-md)] border border-[var(--c-danger)]/30 bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">
                  {error}
                </p>
              )}

              <div className="mt-5 flex justify-end">
                <Button size="sm" onClick={onClose}>Listo</Button>
              </div>
            </>
          )}

        </div>
      </div>
    </div>
  );
}
