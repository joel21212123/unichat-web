import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAppContext } from '../../app/providers/ContextProvider';
import { getInvitacionEspacio, unirseEspacio, type EspacioPreview } from './service';
import { Button } from '../../shared/components/Button';

type State = 'loading' | 'preview' | 'joining' | 'not_found' | 'inactive' | 'joined';

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function JoinServerPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { setContext } = useAppContext();
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [phase, setPhase] = useState<State>('loading');
  const [preview, setPreview] = useState<EspacioPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const invitationCode = code ? safeDecode(code).trim() : '';

  // Limpiar timer de navegación al desmontar
  useEffect(() => () => { if (navTimerRef.current) clearTimeout(navTimerRef.current); }, []);

  useEffect(() => {
    if (!invitationCode) { setPhase('not_found'); return; }
    getInvitacionEspacio(invitationCode)
      .then((p) => {
        if (!p) { setPhase('not_found'); return; }
        setPreview(p);
        setPhase('preview');
      })
      .catch(() => setPhase('not_found'));
  }, [invitationCode]);

  const handleJoin = async () => {
    if (!invitationCode) return;
    setPhase('joining');
    setError(null);
    try {
      const espacioId = await unirseEspacio(invitationCode);
      setPhase('joined');
      // Cambiar a contexto personal y navegar al servidor
      navTimerRef.current = setTimeout(() => {
        setContext('personal');
        navigate(`/app/servidor/${espacioId}`, { replace: true });
      }, 800);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo unir al servidor');
      setPhase('preview');
    }
  };

  if (phase === 'loading') {
    return (
      <div className="flex h-screen items-center justify-center bg-[var(--c-bg)]">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
      </div>
    );
  }

  if (phase === 'not_found') {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[var(--c-bg)] px-4 text-center">
        <div className="mb-4 text-5xl">🔗</div>
        <h1 className="text-xl font-semibold">Invitación no válida</h1>
        <p className="mt-2 max-w-sm text-sm text-[var(--c-text-muted)]">
          Este link de invitación no es válido, ha expirado o ha sido desactivado.
        </p>
      </div>
    );
  }

  if (phase === 'inactive') {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[var(--c-bg)] px-4 text-center">
        <div className="mb-4 text-5xl">🚫</div>
        <h1 className="text-xl font-semibold">Invitación desactivada</h1>
        <p className="mt-2 max-w-sm text-sm text-[var(--c-text-muted)]">
          Esta invitación ya no está activa. Pide al administrador un nuevo link.
        </p>
      </div>
    );
  }

  if (phase === 'joined') {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[var(--c-bg)] px-4 text-center">
        <div className="mb-4 text-5xl">✅</div>
        <h1 className="text-xl font-semibold">¡Te has unido!</h1>
        <p className="mt-2 text-sm text-[var(--c-text-muted)]">
          Redirigiendo al servidor...
        </p>
      </div>
    );
  }

  // phase === 'preview'
  if (!preview) return null;

  return (
    <div className="flex h-screen items-center justify-center bg-[var(--c-bg)] px-4">
      <div className="w-full max-w-sm overflow-hidden rounded-[var(--radius-xl)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-lg">
        {/* Banner */}
        <div
          className="h-24"
          style={{ background: `linear-gradient(135deg, ${preview.colorHex}, color-mix(in oklch, ${preview.colorHex} 50%, #000))` }}
        />

        <div className="-mt-10 px-6 pb-6">
          {/* Icon */}
          <span
            className="flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-[var(--c-bg-soft)] text-xl font-bold text-white shadow-md"
            style={{ background: `linear-gradient(135deg, ${preview.colorHex}, color-mix(in oklch, ${preview.colorHex} 60%, #000))` }}
          >
            {preview.iconoTexto}
          </span>

          <h2 className="mt-3 text-lg font-bold">{preview.nombre}</h2>
          {preview.descripcion && (
            <p className="mt-1 text-sm text-[var(--c-text-muted)]">{preview.descripcion}</p>
          )}

          {/* Stats */}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Stat label="Propietario" value={preview.propietarioNombre} />
            <Stat label="Miembros" value={String(preview.miembroCount)} />
          </div>

          {error && (
            <div className="mt-4 rounded-md border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">
              {error}
            </div>
          )}

          <Button
            full
            size="lg"
            className="mt-5"
            onClick={handleJoin}
            loading={phase === 'joining'}
          >
            Unirse al servidor
          </Button>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">{label}</div>
      <div className="mt-0.5 truncate text-xs">{value}</div>
    </div>
  );
}
