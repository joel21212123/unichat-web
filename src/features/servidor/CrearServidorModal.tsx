import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../shared/components/Button';
import { XIcon, CopyIcon } from '../../shared/components/Icon';
import { createEspacio, createInvitacionEspacio, buildServerInviteUrl } from './service';

const COLOR_PALETTE = [
  '#6c8ef5', '#f56c6c', '#6cf5a1', '#f5d46c',
  '#b06cf5', '#f56cb0', '#6cccf5', '#f5a06c',
  '#6c6cf5', '#8cf56c', '#f56c9a', '#a0a0a0',
];

type Step = 'info' | 'customize' | 'done';

interface Props {
  onClose: () => void;
}

export function CrearServidorModal({ onClose }: Props) {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('info');

  // Step 1: info
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');

  // Step 2: customize
  const [iconoTexto, setIconoTexto] = useState('');
  const [colorHex, setColorHex] = useState(COLOR_PALETTE[0]);
  const [privacidad, setPrivacidad] = useState<'abierto' | 'privado'>('abierto');

  // Step 3: done
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canNext = nombre.trim().length >= 2;

  const handleCreate = async () => {
    setSaving(true);
    setError(null);
    try {
      const espacioId = await createEspacio(
        nombre.trim(),
        descripcion.trim() || undefined,
        iconoTexto || undefined,
        colorHex,
        'libre',
        privacidad,
      );
      setCreatedId(espacioId);
      // Crear invitación permanente por defecto
      try {
        const inv = await createInvitacionEspacio(espacioId);
        setInviteCode(inv.codigo);
      } catch { /* invite opcional */ }
      setStep('done');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al crear servidor');
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = () => {
    if (!inviteCode) return;
    navigator.clipboard.writeText(buildServerInviteUrl(inviteCode));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const goToServer = () => {
    if (createdId) {
      navigate(`/app/servidor/${createdId}`);
      onClose();
    }
  };

  const iconPreview = iconoTexto || nombre.slice(0, 2).toUpperCase();

  return (
    <div className="uc-modal-backdrop" onClick={onClose}>
      <div className="uc-modal-panel w-full max-w-md" onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
          <div>
            <h3 className="text-base font-semibold">
              {step === 'done' ? '¡Servidor creado!' : 'Crear servidor'}
            </h3>
            <p className="text-xs text-[var(--c-text-subtle)]">
              {step === 'info' && 'Tu espacio para comunidades, estudios o amigos.'}
              {step === 'customize' && 'Dale personalidad a tu servidor.'}
              {step === 'done' && 'Invita a otros para empezar.'}
            </p>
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

        {/* ── Step 1: Info ──────────────────────────────────────── */}
        {step === 'info' && (
          <div className="space-y-4 p-5">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                Nombre del servidor
              </span>
              <input
                autoFocus
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && canNext && setStep('customize')}
                placeholder="Mi Club de Estudio"
                maxLength={50}
                className="h-10 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                Descripción <span className="normal-case font-normal">(opcional)</span>
              </span>
              <input
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="¿De qué trata este servidor?"
                maxLength={200}
                className="h-10 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button onClick={onClose} className="rounded-[var(--radius-sm)] px-4 py-2 text-sm text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]">
                Cancelar
              </button>
              <button
                onClick={() => setStep('customize')}
                disabled={!canNext}
                className="rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}

        {/* ── Step 2: Customize ─────────────────────────────────── */}
        {step === 'customize' && (
          <div className="space-y-5 p-5">
            {/* Icono + color preview */}
            <div className="flex items-center gap-4">
              <span
                className="flex h-16 w-16 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-md"
                style={{ background: `linear-gradient(135deg, ${colorHex}, color-mix(in oklch, ${colorHex} 50%, #000))` }}
              >
                {iconPreview.slice(0, 2)}
              </span>
              <div>
                <p className="font-semibold">{nombre || 'Tu servidor'}</p>
                <p className="text-xs text-[var(--c-text-subtle)]">
                  {privacidad === 'abierto' ? 'Cualquiera con el link puede unirse' : 'Solo por invitación'}
                </p>
              </div>
            </div>

            {/* Icon text */}
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                Letras del icono <span className="normal-case font-normal">(2 caracteres)</span>
              </span>
              <input
                value={iconoTexto}
                onChange={(e) => setIconoTexto(e.target.value.slice(0, 2).toUpperCase())}
                placeholder={nombre.slice(0, 2).toUpperCase()}
                maxLength={2}
                className="h-10 w-20 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-center text-lg font-bold focus:border-[var(--c-primary)] focus:outline-none"
              />
            </label>

            {/* Color picker */}
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                Color
              </p>
              <div className="grid grid-cols-6 gap-2">
                {COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    onClick={() => setColorHex(c)}
                    className="h-9 w-9 rounded-xl transition-transform hover:scale-110"
                    style={{ background: c }}
                    aria-label={c}
                  >
                    {colorHex === c && (
                      <span className="flex h-full w-full items-center justify-center text-lg text-white drop-shadow-md">✓</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Privacidad */}
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                Privacidad
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['abierto', 'privado'] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setPrivacidad(p)}
                    className={[
                      'rounded-[var(--radius-md)] border px-3 py-2.5 text-left transition-colors',
                      privacidad === p
                        ? 'border-[var(--c-primary)] bg-[var(--c-primary-soft)]'
                        : 'border-[var(--c-border)] hover:bg-[var(--c-bg-raised)]',
                    ].join(' ')}
                  >
                    <p className="text-sm font-medium capitalize">{p === 'abierto' ? 'Abierto' : 'Privado'}</p>
                    <p className="text-[10px] text-[var(--c-text-subtle)]">
                      {p === 'abierto' ? 'Visible para todos' : 'Solo invitados'}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setStep('info')} className="rounded-[var(--radius-sm)] px-4 py-2 text-sm text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]">
                Atrás
              </button>
              <Button onClick={handleCreate} loading={saving}>
                Crear servidor
              </Button>
            </div>
          </div>
        )}

        {/* ── Step 3: Done ───────────────────────────────────────── */}
        {step === 'done' && (
          <div className="space-y-5 p-5 text-center">
            {/* Preview card */}
            <div className="mx-auto max-w-xs overflow-hidden rounded-[var(--radius-lg)] border border-[var(--c-border)] bg-[var(--c-bg-soft)]">
              <div className="h-16" style={{ background: `linear-gradient(135deg, ${colorHex}, color-mix(in oklch, ${colorHex} 50%, #000))` }} />
              <div className="-mt-8 px-4 pb-4 text-left">
                <span
                  className="flex h-14 w-14 items-center justify-center rounded-2xl border-4 border-[var(--c-bg-soft)] text-lg font-bold text-white"
                  style={{ background: `linear-gradient(135deg, ${colorHex}, color-mix(in oklch, ${colorHex} 60%, #000))` }}
                >
                  {iconPreview.slice(0, 2)}
                </span>
                <h3 className="mt-2 text-sm font-bold">{nombre}</h3>
                {descripcion && (
                  <p className="mt-0.5 text-xs text-[var(--c-text-subtle)] line-clamp-2">{descripcion}</p>
                )}
              </div>
            </div>

            {/* Invite link */}
            {inviteCode && (
              <div className="rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-3">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                  Link de invitación
                </p>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={buildServerInviteUrl(inviteCode)}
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
            )}

            <div className="flex justify-center gap-2 pt-2">
              <button onClick={onClose} className="rounded-[var(--radius-sm)] px-4 py-2 text-sm text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]">
                Cerrar
              </button>
              <Button onClick={goToServer}>
                Ir al servidor
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
