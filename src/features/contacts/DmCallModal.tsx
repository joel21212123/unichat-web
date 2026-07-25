import { useEffect, useRef, useState } from 'react';
import { VozRoom } from '../voz/VozRoom';
import { getLiveKitToken } from '../voz/service';
import { useSession } from '../../app/providers/SessionProvider';
import { PhoneIcon, VideoIcon, XIcon } from '../../shared/components/Icon';
import type { ContactUser } from './service';

interface Props {
  contact: ContactUser;
  mode: 'audio' | 'video';
  onClose: () => void;
}

/**
 * Modal de llamada directa (1-a-1) entre contactos usando LiveKit.
 * La sala se identifica por los UUIDs de ambos usuarios ordenados
 * alfabéticamente — así ambos entran automáticamente a la misma sala.
 */
export function DmCallModal({ contact, mode, onClose }: Props) {
  const { user } = useSession();
  const [room, setRoom]       = useState<{ token: string; url: string } | null>(null);
  const [error, setError]     = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);

  // Sala determinista: misma para ambos participantes
  const roomName = user
    ? `unichat-dm-${[user.id, contact.id].sort().join('-')}`
    : '';

  useEffect(() => {
    mountedRef.current = true;
    if (!user || !roomName) { setError('No autenticado'); setLoading(false); return; }
    const nombre = (user.user_metadata?.nombre as string | undefined) ?? user.email ?? 'Usuario';
    getLiveKitToken(roomName, nombre, user.id)
      .then((r) => { if (mountedRef.current) setRoom(r); })
      .catch((e: Error) => { if (mountedRef.current) setError(e.message ?? 'No se pudo obtener token'); })
      .finally(() => { if (mountedRef.current) setLoading(false); });
    return () => { mountedRef.current = false; };
  }, [user, roomName]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div
        className="relative flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-2xl"
        style={{ height: '80vh' }}
      >
        {/* Header */}
        <header className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-3">
          <div className="flex items-center gap-2">
            {mode === 'video'
              ? <VideoIcon size={16} className="text-[var(--c-primary)]" />
              : <PhoneIcon size={16} className="text-[var(--c-success)]" />}
            <span className="font-semibold">
              {mode === 'video' ? 'Videollamada' : 'Llamada'} con {contact.nombre}
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]"
          >
            <XIcon size={16} />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-hidden">
          {loading && (
            <div className="flex h-full items-center justify-center gap-3 text-sm text-[var(--c-text-muted)]">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
              Conectando…
            </div>
          )}
          {error && (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
              <div className="text-4xl">📵</div>
              <p className="text-sm font-medium text-[var(--c-danger)]">{error}</p>
              <p className="text-xs text-[var(--c-text-subtle)]">
                Asegúrate de que el servicio de voz esté disponible.
              </p>
              <button
                onClick={onClose}
                className="mt-2 rounded-[var(--radius-sm)] border border-[var(--c-border)] px-4 py-1.5 text-xs hover:bg-[var(--c-bg-raised)]"
              >
                Cerrar
              </button>
            </div>
          )}
          {room && !error && (
            <VozRoom
              token={room.token}
              serverUrl={room.url}
              channelName={contact.nombre}
              onLeave={onClose}
              initialAudio
              initialVideo={mode === 'video'}
            />
          )}
        </div>
      </div>
    </div>
  );
}
