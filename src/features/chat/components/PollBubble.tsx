import { motion } from 'framer-motion';
import type { PollInfo } from '../model';
import type { VotoInfo } from '../service';

interface Props {
  poll: PollInfo;
  /** Todos los votos de este mensaje */
  votes: VotoInfo[];
  /** ID del usuario actual (para destacar su voto) */
  myId?: string | null;
  isMine: boolean;
  /** Mensaje está pendiente de envío */
  pending?: boolean;
  onVote?: (opcionIdx: number) => void;
}

export function PollBubble({ poll, votes, myId, isMine, pending, onVote }: Props) {
  const totalVotes = votes.length;
  const myVote     = myId ? votes.find((v) => v.usuarioId === myId) : undefined;

  // Conteo de votos por opción
  const counts = poll.opciones.map((_, i) =>
    votes.filter((v) => v.opcionIdx === i).length,
  );

  return (
    <div className="px-4 py-3 space-y-3 min-w-[260px]">
      {/* Cabecera */}
      <div className="flex items-start gap-2">
        <span className="text-base leading-none">📊</span>
        <p className={`text-[14px] font-semibold leading-snug ${isMine ? 'text-white' : 'text-[var(--c-text)]'}`}>
          {poll.pregunta}
        </p>
      </div>

      {/* Opciones */}
      <ul className="space-y-2">
        {poll.opciones.map((opcion, idx) => {
          const count   = counts[idx];
          const pct     = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
          const isMyVote = myVote?.opcionIdx === idx;

          return (
            <li key={idx}>
              <button
                onClick={() => !pending && onVote?.(idx)}
                disabled={!!pending}
                className={[
                  'relative w-full overflow-hidden rounded-lg px-3 py-2 text-left transition-all',
                  isMine
                    ? isMyVote
                      ? 'bg-white/30 ring-1 ring-white/60'
                      : 'bg-white/10 hover:bg-white/20'
                    : isMyVote
                      ? 'ring-1 ring-[var(--c-primary)] bg-[var(--c-primary-soft)]'
                      : 'bg-[var(--c-bg-soft)] hover:bg-[var(--c-bg-raised)]',
                ].join(' ')}
              >
                {/* Barra de progreso animada */}
                <motion.div
                  className={[
                    'absolute inset-0 origin-left rounded-lg',
                    isMine ? 'bg-white/15' : 'bg-[var(--c-primary)]/10',
                  ].join(' ')}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: pct / 100 }}
                  transition={{ duration: 0.4, ease: 'easeOut' }}
                  style={{ transformOrigin: 'left' }}
                />

                {/* Contenido */}
                <div className="relative flex items-center justify-between gap-2">
                  <span className={[
                    'text-[13px] font-medium leading-tight',
                    isMine
                      ? isMyVote ? 'text-white' : 'text-white/90'
                      : isMyVote ? 'text-[var(--c-primary)]' : 'text-[var(--c-text)]',
                  ].join(' ')}>
                    {isMyVote && <span className="mr-1">✓</span>}
                    {opcion}
                  </span>
                  <span className={[
                    'shrink-0 text-[11px] font-semibold tabular-nums',
                    isMine ? 'text-white/70' : 'text-[var(--c-text-subtle)]',
                  ].join(' ')}>
                    {pct}%
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      {/* Total */}
      <p className={`text-[11px] ${isMine ? 'text-white/60' : 'text-[var(--c-text-subtle)]'}`}>
        {totalVotes === 0
          ? 'Sin votos aún — sé el primero'
          : `${totalVotes} voto${totalVotes !== 1 ? 's' : ''}`}
      </p>
    </div>
  );
}
