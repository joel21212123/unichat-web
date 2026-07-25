import { useState } from 'react';
import { Button } from '../../shared/components/Button';
import { XIcon, CopyIcon } from '../../shared/components/Icon';
import { createInvitacionEspacio, buildServerInviteUrl } from './service';

type ExpirarOpcion = 'permanente' | '30min' | '1h' | '24h' | '7d' | 'personalizado';

interface Props {
  espacioId: string;
  onCreated?: () => void;
  onClose: () => void;
}

export function CreateInviteModal({ espacioId, onCreated, onClose }: Props) {
  const [usosMaximos, setUsosMaximos] = useState('');
  const [expirar, setExpirar] = useState<ExpirarOpcion>('permanente');
  const [customDate, setCustomDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Success state
  const [doneCode, setDoneCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const computeExpiraEn = (): string | undefined => {
    if (expirar === 'permanente') return undefined;
    if (expirar === 'personalizado') {
      if (!customDate) throw new Error('Selecciona una fecha de expiración');
      const selected = new Date(customDate);
      if (Number.isNaN(selected.getTime()) || selected <= new Date()) {
        throw new Error('La fecha de expiración debe ser futura');
      }
      return selected.toISOString();
    }
    const now = new Date();
    switch (expirar) {
      case '30min': return new Date(now.getTime() + 30 * 60000).toISOString();
      case '1h':    return new Date(now.getTime() + 60 * 60000).toISOString();
      case '24h':   return new Date(now.getTime() + 24 * 3600000).toISOString();
      case '7d':    return new Date(now.getTime() + 7 * 86400000).toISOString();
      default:      return undefined;
    }
  };

  const handleCreate = async () => {
    setSaving(true);
    setError(null);
    try {
      const max = usosMaximos.trim() ? Number(usosMaximos) : undefined;
      if (max != null && (!Number.isInteger(max) || max < 1)) {
        throw new Error('El límite de usos debe ser un número mayor a cero');
      }
      const exp = computeExpiraEn();
      const inv = await createInvitacionEspacio(espacioId, max, exp);
      setDoneCode(inv.codigo);
      onCreated?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al crear invitación');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = () => {
    if (!doneCode) return;
    navigator.clipboard.writeText(buildServerInviteUrl(doneCode));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Done screen
  if (doneCode) {
    return (
      <div className="uc-modal-backdrop" onClick={onClose}>
        <div className="uc-modal-panel w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
            <h3 className="text-base font-semibold">Invitación creada</h3>
            <button onClick={onClose} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]">
              <XIcon size={16} />
            </button>
          </div>
          <div className="space-y-4 p-5">
            <div className="rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                Código de invitación
              </p>
              <p className="mb-2 text-center font-mono text-lg font-bold tracking-widest text-[var(--c-primary)]">{doneCode}</p>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={buildServerInviteUrl(doneCode)}
                  className="h-9 flex-1 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg)] px-3 text-xs text-[var(--c-text-muted)] focus:outline-none"
                />
                <button
                  onClick={handleCopy}
                  className="flex h-9 items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-3 text-xs font-medium text-white hover:opacity-90"
                >
                  <CopyIcon size={12} />
                  {copied ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </div>
            <div className="flex justify-end">
              <button onClick={onClose} className="rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90">
                Listo
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="uc-modal-backdrop" onClick={onClose}>
      <div className="uc-modal-panel w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
          <div>
            <h3 className="text-base font-semibold">Nueva invitación</h3>
            <p className="text-xs text-[var(--c-text-subtle)]">Configura quién y cuándo puede unirse.</p>
          </div>
          <button onClick={onClose} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]">
            <XIcon size={16} />
          </button>
        </div>

        {error && (
          <div className="mx-5 mt-4 rounded-md border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">
            {error}
          </div>
        )}

        <div className="space-y-5 p-5">
          {/* Usos máximos */}
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Límite de usos
            </span>
            <input
              type="number"
              min={1}
              value={usosMaximos}
              onChange={(e) => setUsosMaximos(e.target.value)}
              placeholder="Ilimitado"
              className="h-10 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
            />
            <p className="mt-1 text-[10px] text-[var(--c-text-subtle)]">Deja vacío para usos ilimitados.</p>
          </label>

          {/* Expiración */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Expiración
            </p>
            <div className="grid grid-cols-3 gap-2">
              {([
                ['permanente', 'Permanente'],
                ['30min', '30 min'],
                ['1h', '1 hora'],
                ['24h', '24 horas'],
                ['7d', '7 días'],
                ['personalizado', 'Fecha'],
              ] as [ExpirarOpcion, string][]).map(([val, label]) => (
                <button
                  key={val}
                  onClick={() => setExpirar(val)}
                  className={[
                    'rounded-[var(--radius-md)] border px-2 py-2 text-xs font-medium transition-colors',
                    expirar === val
                      ? 'border-[var(--c-primary)] bg-[var(--c-primary-soft)] text-[var(--c-text)]'
                      : 'border-[var(--c-border)] text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]',
                  ].join(' ')}
                >
                  {label}
                </button>
              ))}
            </div>
            {expirar === 'personalizado' && (
              <input
                type="datetime-local"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                min={new Date().toISOString().slice(0, 16)}
                className="mt-2 h-10 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
              />
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={onClose} className="rounded-[var(--radius-sm)] px-4 py-2 text-sm text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]">
              Cancelar
            </button>
            <Button onClick={handleCreate} loading={saving}>
              Crear invitación
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
