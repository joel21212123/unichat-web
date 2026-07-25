import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Avatar } from '../../../shared/components/Avatar';
import { Button } from '../../../shared/components/Button';
import { HashIcon, UsersIcon } from '../../../shared/components/Icon';
import { useSession } from '../../../app/providers/SessionProvider';
import { useAppContext } from '../../../app/providers/ContextProvider';
import { getChannelByInviteCode, joinChannel } from '../service';
import type { ChannelPreview } from '../service';

type State = 'loading' | 'preview' | 'joining' | 'not_found' | 'inactive' | 'joined';

/**
 * Página de unirse a un canal personal vía link de invitación.
 * Ruta: /app/join/:code
 */
export function JoinChannelPage() {
  const { code }     = useParams<{ code: string }>();
  const { user }     = useSession();
  const { setContext } = useAppContext();
  const navigate     = useNavigate();
  const navTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [phase,   setPhase]   = useState<State>('loading');
  const [preview, setPreview] = useState<ChannelPreview | null>(null);

  // Limpiar timer de navegación al desmontar
  useEffect(() => () => { if (navTimerRef.current) clearTimeout(navTimerRef.current); }, []);

  useEffect(() => {
    if (!code) { setPhase('not_found'); return; }
    let active = true;

    getChannelByInviteCode(code)
      .then((data) => {
        if (!active) return;
        if (!data) { setPhase('not_found'); return; }
        setPreview(data);
        setPhase('preview');
      })
      .catch(() => { if (active) setPhase('not_found'); });

    return () => { active = false; };
  }, [code]);

  const handleJoin = async () => {
    if (!preview || !user) return;
    setPhase('joining');
    try {
      const convId = await joinChannel(user.id, preview.id);
      setPhase('joined');
      // Cambiar al contexto personal y navegar al canal
      setContext('personal');
      navTimerRef.current = setTimeout(() => navigate(`/app/chats/${convId}`, { replace: true }), 600);
    } catch {
      setPhase('preview'); // permitir reintentar
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--c-bg)] px-4">
      <div className="w-full max-w-sm">

        {/* Loading */}
        {phase === 'loading' && (
          <div className="flex flex-col items-center gap-3">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
            <p className="text-sm text-[var(--c-text-muted)]">Verificando invitación…</p>
          </div>
        )}

        {/* No encontrado / desactivado */}
        {(phase === 'not_found' || phase === 'inactive') && (
          <div className="text-center">
            <div className="mb-4 text-6xl">🔗</div>
            <h1 className="mb-2 text-xl font-bold">Link inválido</h1>
            <p className="mb-6 text-sm text-[var(--c-text-muted)]">
              {phase === 'inactive'
                ? 'El creador del canal ha desactivado este link de invitación.'
                : 'Este link no existe o ya fue eliminado.'}
            </p>
            <Button variant="ghost" onClick={() => navigate('/app')}>Volver al inicio</Button>
          </div>
        )}

        {/* Preview del canal */}
        {(phase === 'preview' || phase === 'joining') && preview && (
          <div className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-xl">
            {/* Banner */}
            <div className="h-28 bg-gradient-to-br from-[var(--c-primary)] to-[var(--c-secondary,var(--c-primary))] opacity-80" />

            <div className="-mt-10 px-6 pb-6">
              {/* Icono del canal */}
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-[var(--radius-xl)] border-4 border-[var(--c-bg-soft)] bg-[var(--c-primary-soft)]">
                <HashIcon size={32} className="text-[var(--c-primary)]" />
              </div>

              <h1 className="text-xl font-bold leading-tight">{preview.titulo}</h1>
              <p className="mt-1 text-sm text-[var(--c-text-muted)]">Canal personal</p>

              {/* Stats */}
              <div className="mt-4 flex gap-4 text-sm">
                <div className="flex items-center gap-1.5 text-[var(--c-text-muted)]">
                  <UsersIcon size={15} />
                  <span>{preview.memberCount} miembro{preview.memberCount !== 1 ? 's' : ''}</span>
                </div>
              </div>

              {/* Creador */}
              <div className="mt-3 flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-3 py-2">
                <Avatar name={preview.creatorName} url={null} size={24} />
                <span className="text-xs text-[var(--c-text-muted)]">
                  Creado por <strong className="text-[var(--c-text)]">{preview.creatorName}</strong>
                </span>
              </div>

              {/* CTA */}
              <Button
                full
                size="md"
                className="mt-5"
                loading={phase === 'joining'}
                onClick={handleJoin}
              >
                Unirse al canal
              </Button>

              <p className="mt-3 text-center text-[11px] text-[var(--c-text-subtle)]">
                Al unirte, los miembros del canal podrán ver tu perfil.
              </p>
            </div>
          </div>
        )}

        {/* Ya unido — animación de transición */}
        {phase === 'joined' && (
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--c-primary-soft)] text-[var(--c-primary)]">
              <HashIcon size={30} />
            </div>
            <p className="text-sm font-medium">¡Te has unido al canal!</p>
            <p className="text-xs text-[var(--c-text-muted)]">Redirigiendo…</p>
          </div>
        )}

      </div>
    </div>
  );
}
