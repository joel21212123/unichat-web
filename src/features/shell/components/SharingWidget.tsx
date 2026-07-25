import { useEffect, useRef } from 'react';
import { useSharedStream } from '../../../app/providers/SharedStreamProvider';
import { ScreenIcon, VideoIcon, XIcon, PhoneIcon } from '../../../shared/components/Icon';

/**
 * Widget en el footer del SidePanel — estilo Discord:
 *   - Si hay stream activo (cámara o pantalla): preview en miniatura
 *     con label "Compartiendo: <fuente>" + botón "No compartir".
 *   - Si está en voz: barra "Voz conectada" + canal/curso + colgar.
 *   - Si no, no se renderiza.
 */
export function SharingWidget() {
  const { stream, kind, source, stop, voice, leaveVoice } = useSharedStream();
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.srcObject = stream;
    if (stream) v.play().catch(() => { /* autoplay block */ });
  }, [stream]);

  if (!stream && !voice.connected) return null;

  return (
    <div className="border-t border-[var(--c-border)] bg-[var(--c-bg)] px-2 pt-2">
      {stream && (
        <div className="overflow-hidden rounded-md border border-[var(--c-border)] bg-[var(--c-bg-raised)]">
          <div className="relative">
            <video
              ref={videoRef}
              muted playsInline autoPlay
              className="h-20 w-full bg-black object-cover"
            />
            <button
              onClick={stop}
              aria-label="Detener compartir"
              className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-md bg-black/60 text-white hover:bg-[var(--c-danger)]"
            >
              <XIcon size={12} />
            </button>
          </div>
          <div className="flex items-center gap-2 px-2.5 py-1.5 text-[11px]">
            {kind === 'screen' ? <ScreenIcon size={12} className="text-[var(--c-success)]" /> : <VideoIcon size={12} className="text-[var(--c-success)]" />}
            <div className="min-w-0 flex-1 truncate">
              <span className="text-[var(--c-text-muted)]">{kind === 'screen' ? 'Compartiendo' : 'Cámara en'}</span>{' '}
              <span className="font-medium">{source}</span>
            </div>
          </div>
          <button
            onClick={stop}
            className="mb-2 mx-2 block w-[calc(100%-1rem)] rounded-md bg-[var(--c-danger)] py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[var(--c-danger)]/85"
          >
            No compartir
          </button>
        </div>
      )}

      {voice.connected && (
        <div className="mt-2 overflow-hidden rounded-md border border-[var(--c-border)] bg-[var(--c-bg-raised)]">
          <div className="flex items-center gap-2 px-2.5 py-2">
            <span className="relative flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[var(--c-success)]/15">
              <span className="absolute inset-0 animate-ping rounded-full bg-[var(--c-success)]/40" />
              <SignalBars />
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-[11px] font-semibold text-[var(--c-success)]">Voz conectada</div>
              <div className="truncate text-[10px] text-[var(--c-text-subtle)]">
                {voice.channelName} · {voice.courseName}
              </div>
            </div>
            <button
              onClick={leaveVoice}
              aria-label="Colgar"
              className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--c-danger)] text-white hover:bg-[var(--c-danger)]/85"
            >
              <PhoneIcon size={13} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SignalBars() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" className="text-[var(--c-success)]" aria-hidden>
      <rect x="3" y="14" width="3" height="6" rx="1"/>
      <rect x="9" y="10" width="3" height="10" rx="1"/>
      <rect x="15" y="6" width="3" height="14" rx="1"/>
    </svg>
  );
}
