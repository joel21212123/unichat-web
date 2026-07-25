import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Avatar } from '../../../shared/components/Avatar';
import { Button } from '../../../shared/components/Button';
import { useSession } from '../../../app/providers/SessionProvider';
import { fetchUserProfile, type UserProfile } from '../../profile/service';
import {
  fetchRelacion,
  sendRequest,
  acceptRequest,
  removeContact,
  findOrCreateDm,
  type EstadoRelacion,
} from '../../contacts/service';

// ─── Presencia ────────────────────────────────────────────────────────────────

const PRESENCIA_COLOR: Record<string, string> = {
  online:  'bg-green-500',
  away:    'bg-yellow-400',
  busy:    'bg-red-500',
  offline: 'bg-gray-400',
};

const PRESENCIA_LABEL: Record<string, string> = {
  online:  'En línea',
  away:    'Ausente',
  busy:    'Ocupado',
  offline: 'Desconectado',
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export function ProfilePage() {
  const { userId }          = useParams<{ userId: string }>();
  const { user }            = useSession();
  const navigate            = useNavigate();

  const [profile, setProfile]   = useState<UserProfile | null>(null);
  const [relacion, setRelacion] = useState<EstadoRelacion>(null);
  const [solicitanteId, setSolicitanteId] = useState<string | null>(null);
  const [loading, setLoading]   = useState(true);
  const [actioning, setActioning] = useState(false);

  const isOwn = user?.id === userId;
  const dmPromiseRef = useRef<Promise<string | null> | null>(null);

  useEffect(() => {
    if (!userId || !user) return;
    setLoading(true);

    const tasks: Promise<void>[] = [
      fetchUserProfile(userId).then((p) => { if (p) setProfile(p); }),
    ];

    if (!isOwn) {
      tasks.push(
        fetchRelacion(user.id, userId).then(({ relacion: r, solicitanteId: s }) => {
          setRelacion(r);
          setSolicitanteId(s);
        }),
      );
    }

    Promise.all(tasks).finally(() => setLoading(false));
  }, [userId, user, isOwn]);

  const handleSendMessage = async () => {
    if (!user || !userId) return;
    // Evitar doble click: si ya hay un DM en vuelo, reusar la promesa
    if (dmPromiseRef.current) {
      const convId = await dmPromiseRef.current;
      if (convId) navigate(`/app/chats/${convId}`);
      return;
    }
    setActioning(true);
    const promise = findOrCreateDm(user.id, userId).catch(() => null);
    dmPromiseRef.current = promise;
    try {
      const convId = await promise;
      if (convId) navigate(`/app/chats/${convId}`);
    } finally {
      setActioning(false);
      dmPromiseRef.current = null;
    }
  };

  const handleContactAction = async () => {
    if (!user || !userId) return;
    setActioning(true);
    try {
      if (relacion === null) {
        await sendRequest(user.id, userId, profile?.nombre);
        setRelacion('pendiente_enviada');
        setSolicitanteId(user.id);
      } else if (relacion === 'pendiente_recibida' && solicitanteId) {
        await acceptRequest(user.id, solicitanteId);
        setRelacion('aceptado');
      } else if (relacion === 'aceptado') {
        await removeContact(user.id, userId);
        setRelacion(null);
        setSolicitanteId(null);
      }
    } catch { /* silencioso */ } finally {
      setActioning(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <span className="text-5xl">😕</span>
        <p className="text-base font-medium">Usuario no encontrado</p>
        <button
          onClick={() => navigate(-1)}
          className="text-sm text-[var(--c-primary)] hover:underline"
        >
          Volver
        </button>
      </div>
    );
  }

  const rolBadge: Record<string, string> = {
    Alumno:         'bg-blue-500/15 text-blue-500',
    Docente:        'bg-emerald-500/15 text-emerald-500',
    Administrador:  'bg-purple-500/15 text-purple-500',
  };

  const contactLabel = () => {
    if (relacion === 'aceptado')         return 'Contacto ✓';
    if (relacion === 'pendiente_enviada') return 'Solicitud enviada';
    if (relacion === 'pendiente_recibida') return 'Aceptar solicitud';
    return 'Agregar contacto';
  };

  const contactVariant = () => {
    if (relacion === 'aceptado')          return 'subtle' as const;
    if (relacion === 'pendiente_enviada') return 'ghost' as const;
    return 'primary' as const;
  };

  return (
    <div className="h-full overflow-y-auto bg-[var(--c-bg)]">
      <div className="mx-auto max-w-2xl pb-12">

        {/* ── Banner ───────────────────────────────────────────────────── */}
        <div className="relative h-36 overflow-hidden bg-gradient-to-br from-[var(--c-primary-soft)] to-[var(--c-secondary)]">
          {profile.bannerUrl && (
            <img
              src={profile.bannerUrl}
              alt="Banner"
              className="h-full w-full object-cover"
            />
          )}
          {/* Back button */}
          <button
            onClick={() => navigate(-1)}
            className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm hover:bg-black/50 transition-colors"
            aria-label="Volver"
          >
            ←
          </button>
        </div>

        {/* ── Avatar + nombre ──────────────────────────────────────────── */}
        <div className="relative px-6">
          {/* Avatar — sobresale del banner */}
          <div className="absolute -top-12">
            <div className="relative">
              <Avatar name={profile.nombre} url={profile.avatarUrl} size={88}
                className="ring-4 ring-[var(--c-bg)]"
              />
              {/* Presencia dot */}
              <span
                className={[
                  'absolute bottom-1 right-1 h-4 w-4 rounded-full ring-2 ring-[var(--c-bg)]',
                  PRESENCIA_COLOR[profile.presencia] ?? 'bg-gray-400',
                ].join(' ')}
                title={PRESENCIA_LABEL[profile.presencia]}
              />
            </div>
          </div>

          {/* Action buttons — alineados a la derecha */}
          {!isOwn && (
            <div className="flex flex-col sm:flex-row sm:justify-end gap-2 pt-3">
              <Button variant="ghost" size="sm" loading={actioning} onClick={handleSendMessage}>
                Enviar mensaje
              </Button>
              <Button variant={contactVariant()} size="sm" loading={actioning} onClick={handleContactAction}>
                {contactLabel()}
              </Button>
            </div>
          )}

          {/* Info del usuario */}
          <div className="mt-14 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold leading-tight">{profile.nombre}</h1>
              <span className={[
                'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                rolBadge[profile.rol] ?? 'bg-gray-500/15 text-gray-500',
              ].join(' ')}>
                {profile.rol}
              </span>
            </div>

            {profile.handle && (
              <p className="text-sm text-[var(--c-text-subtle)]">@{profile.handle}</p>
            )}

            {profile.pronombres && (
              <p className="text-xs text-[var(--c-text-muted)] italic">{profile.pronombres}</p>
            )}

            <p className="text-xs text-[var(--c-text-subtle)] flex items-center gap-1.5 pt-0.5">
              <span className={[
                'inline-block h-2.5 w-2.5 rounded-full flex-none',
                PRESENCIA_COLOR[profile.presencia] ?? 'bg-gray-400',
              ].join(' ')} />
              {PRESENCIA_LABEL[profile.presencia]}
              {profile.lastSeenAt && profile.presencia === 'offline' && (
                <span className="text-[var(--c-text-subtle)]">
                  · Hace{' '}
                  {formatLastSeen(profile.lastSeenAt)}
                </span>
              )}
            </p>
          </div>

          {/* ── Bio ───────────────────────────────────────────────────── */}
          {profile.bio && (
            <div className="mt-5 rounded-[var(--radius-lg)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-4">
              <p className="text-[13px] leading-relaxed text-[var(--c-text)]">{profile.bio}</p>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatLastSeen(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins  = Math.floor(diff / 60_000);
  if (mins < 60)   return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs  < 24)   return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}
