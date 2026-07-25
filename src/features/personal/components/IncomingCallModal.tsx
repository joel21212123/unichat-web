import { useEffect, useRef } from 'react';
import { Avatar } from '../../../shared/components/Avatar';
import { PhoneIcon, VideoIcon } from '../../../shared/components/Icon';

interface Props {
  callerName: string;
  callerAvatarUrl?: string | null;
  hasVideo: boolean;
  onAccept: () => void;
  onReject: () => void;
}

// ── Ringtone hook ──────────────────────────────────────────────────────────

/**
 * Genera un tono de llamada usando la Web Audio API.
 * Dos pitidos cortos cada 3 segundos, similar al tono de telefonía.
 * Se detiene automáticamente cuando el componente se desmonta.
 */
function useRingtone() {
  const ctxRef = useRef<AudioContext | null>(null);
  const itvRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const beep = (ctx: AudioContext, freq: number, startAt: number, duration: number) => {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.22, startAt);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
      osc.start(startAt);
      osc.stop(startAt + duration + 0.01);
    };

    const ring = () => {
      try {
        if (!ctxRef.current || ctxRef.current.state === 'closed') {
          ctxRef.current = new AudioContext();
        }
        const ctx = ctxRef.current;
        if (ctx.state === 'suspended') { ctx.resume().catch(() => {}); }
        const t = ctx.currentTime;
        beep(ctx, 480, t,        0.28); // primer pitido
        beep(ctx, 480, t + 0.38, 0.28); // segundo pitido
      } catch { /* audio bloqueado — ignorar silenciosamente */ }
    };

    ring();
    itvRef.current = setInterval(ring, 3_200);

    return () => {
      if (itvRef.current) clearInterval(itvRef.current);
      ctxRef.current?.close().catch(() => {});
      ctxRef.current = null;
    };
  }, []);
}

// ── Componente ─────────────────────────────────────────────────────────────

export function IncomingCallModal({
  callerName, callerAvatarUrl, hasVideo, onAccept, onReject,
}: Props) {
  useRingtone();

  return (
    /* Fondo blur oscuro — z-[9999] para flotar sobre cualquier otro modal */
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
         aria-modal="true" role="dialog" aria-label="Llamada entrante">

      {/* Bloquea clics al fondo */}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />

      <div
        className="relative w-full max-w-sm overflow-hidden rounded-[var(--radius-xl)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-2xl"
        style={{ animation: 'callSlideIn 0.28s cubic-bezier(0.34,1.56,0.64,1)' }}
      >
        {/* Franja de color superior */}
        <div className="h-1.5 bg-gradient-to-r from-[var(--c-primary)] to-[var(--c-secondary,var(--c-primary))]" />

        <div className="flex flex-col items-center gap-5 px-6 py-8">

          {/* Avatar con anillo pulsante */}
          <div className="relative">
            {/* Anillo exterior — pulsa lento */}
            <span className="absolute inset-0 rounded-full animate-ping bg-[var(--c-primary)]/20 scale-125" />
            {/* Anillo interior — pulsa rápido */}
            <span className="absolute inset-0 rounded-full animate-ping bg-[var(--c-primary)]/10 scale-150"
                  style={{ animationDuration: '1.6s', animationDelay: '0.3s' }} />
            <Avatar
              name={callerName}
              url={callerAvatarUrl}
              size={88}
              className="relative ring-4 ring-[var(--c-bg-soft)]"
            />
          </div>

          {/* Info del llamador */}
          <div className="text-center">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--c-text-subtle)]">
              {hasVideo ? 'Videollamada entrante' : 'Llamada de voz entrante'}
            </p>
            <h2 className="mt-1.5 text-2xl font-bold leading-tight">{callerName}</h2>
            <p className="mt-1 text-xs text-[var(--c-text-muted)] animate-pulse">Llamando…</p>
          </div>

          {/* Botones Rechazar / Aceptar */}
          <div className="flex items-end justify-center gap-12 mt-1">

            {/* Rechazar */}
            <div className="flex flex-col items-center gap-2">
              <button
                onClick={onReject}
                aria-label="Rechazar llamada"
                className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--c-danger)] text-white shadow-lg transition-all duration-150 hover:scale-110 hover:brightness-110 active:scale-95"
              >
                <PhoneIcon size={24} className="rotate-[135deg]" />
              </button>
              <span className="text-xs font-medium text-[var(--c-text-subtle)]">Rechazar</span>
            </div>

            {/* Aceptar */}
            <div className="flex flex-col items-center gap-2">
              <button
                onClick={onAccept}
                aria-label="Aceptar llamada"
                className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--c-success,#22c55e)] text-white shadow-lg transition-all duration-150 hover:scale-110 hover:brightness-110 active:scale-95"
              >
                {hasVideo ? <VideoIcon size={24} /> : <PhoneIcon size={24} />}
              </button>
              <span className="text-xs font-medium text-[var(--c-text-subtle)]">Aceptar</span>
            </div>

          </div>
        </div>
      </div>

      {/* Animación keyframe inline — evita dependencia de librería de animación */}
      <style>{`
        @keyframes callSlideIn {
          from { opacity: 0; transform: scale(0.85) translateY(24px); }
          to   { opacity: 1; transform: scale(1)    translateY(0);    }
        }
      `}</style>
    </div>
  );
}
