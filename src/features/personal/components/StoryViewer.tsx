import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Avatar } from '../../../shared/components/Avatar';
import { TrashIcon, XIcon } from '../../../shared/components/Icon';
import { relativeTime } from '../../../shared/utils/time';
import { deleteHistoria, markHistoriaVista, type StoryGroup } from '../service';

interface Props {
  groups: StoryGroup[];
  initialGroupIdx: number;
  myId: string;
  onDeleted: () => void;
  onClose: () => void;
}

const DURATION_MS = 5000;

export function StoryViewer({ groups, initialGroupIdx, myId, onDeleted, onClose }: Props) {
  const [groupIdx,  setGroupIdx]  = useState(initialGroupIdx);
  const [storyIdx,  setStoryIdx]  = useState(0);
  const [progress,  setProgress]  = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const group   = groups[groupIdx];
  const historia = group?.historias[storyIdx];

  const goNext = useCallback(() => {
    if (!group) return;
    if (storyIdx < group.historias.length - 1) {
      setStoryIdx((i) => i + 1);
    } else if (groupIdx < groups.length - 1) {
      setGroupIdx((g) => g + 1);
      setStoryIdx(0);
    } else {
      onClose();
    }
  }, [group, storyIdx, groupIdx, groups.length, onClose]);

  const goPrev = useCallback(() => {
    if (storyIdx > 0) {
      setStoryIdx((i) => i - 1);
    } else if (groupIdx > 0) {
      const prevGroup = groups[groupIdx - 1];
      setGroupIdx((g) => g - 1);
      setStoryIdx(prevGroup.historias.length - 1);
    }
  }, [storyIdx, groupIdx, groups]);

  // Auto-avance + progreso
  useEffect(() => {
    setProgress(0);
    if (timerRef.current) clearInterval(timerRef.current);
    const step = 100 / (DURATION_MS / 50);
    timerRef.current = setInterval(() => {
      setProgress((p) => {
        if (p + step >= 100) {
          clearInterval(timerRef.current!);
          goNext();
          return 100;
        }
        return p + step;
      });
    }, 50);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [groupIdx, storyIdx, goNext]);

  // Marcar como vista
  useEffect(() => {
    if (!historia || historia.usuarioId === myId) return;
    void markHistoriaVista(historia.id, myId);
  }, [historia, myId]);

  if (!group || !historia) return null;

  const handleDelete = async () => {
    if (historia.usuarioId !== myId || deleting) return;
    if (!window.confirm('¿Eliminar esta historia? Esta acción no se puede deshacer.')) return;
    setDeleting(true);
    setDeleteError(null);
    if (timerRef.current) clearInterval(timerRef.current);
    try {
      await deleteHistoria(historia.id);
      onDeleted();
      onClose();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'No se pudo eliminar la historia.');
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      <AnimatePresence mode="wait">
        <motion.div
          key={`${groupIdx}-${storyIdx}`}
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="relative flex h-full max-h-[100dvh] w-full max-w-sm flex-col overflow-hidden"
          style={{ background: historia.imagenUrl ? 'black' : historia.color }}
        >
          {/* Imagen de fondo */}
          {historia.imagenUrl && (
            <img
              src={historia.imagenUrl}
              alt="Historia"
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          {/* Overlay oscuro para legibilidad */}
          {historia.imagenUrl && (
            <div className="absolute inset-0 bg-black/30" />
          )}

          {/* Contenido relativo */}
          <div className="relative flex flex-1 flex-col">

            {/* ── Barras de progreso ─────────────────────────────────── */}
            <div className="flex gap-1 px-3 pt-3">
              {group.historias.map((_, i) => (
                <div key={i} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/30">
                  <div
                    className="h-full bg-white transition-none rounded-full"
                    style={{
                      width: i < storyIdx ? '100%' : i === storyIdx ? `${progress}%` : '0%',
                    }}
                  />
                </div>
              ))}
            </div>

            {/* ── Header ─────────────────────────────────────────────── */}
            <div className="relative z-20 flex items-center gap-3 px-3 py-3">
              <Avatar name={group.nombre} url={group.avatarUrl} size={36} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">{group.nombre}</p>
                <p className="text-[10px] text-white/70">{relativeTime(historia.createdAt)}</p>
              </div>
              {historia.usuarioId === myId && (
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  disabled={deleting}
                  aria-label="Eliminar historia"
                  title="Eliminar historia"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white hover:bg-red-600/80 disabled:opacity-50"
                >
                  <TrashIcon size={15} />
                </button>
              )}
              <button
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white"
              >
                <XIcon size={16} />
              </button>
            </div>

            {deleteError && (
              <p className="relative z-20 mx-3 rounded-md bg-red-600/90 px-3 py-2 text-center text-xs text-white">{deleteError}</p>
            )}

            {/* ── Texto de la historia ─────────────────────────────────── */}
            {historia.texto && (
              <div className="flex flex-1 items-center justify-center px-8 text-center">
                <p className="text-xl font-semibold leading-snug text-white drop-shadow-lg">
                  {historia.texto}
                </p>
              </div>
            )}

            {/* ── Zonas de toque prev/next ────────────────────────────── */}
            <div className="absolute inset-0 z-10 flex">
              <button className="w-1/3 h-full" onClick={goPrev} aria-label="Anterior" />
              <div className="flex-1" />
              <button className="w-1/3 h-full" onClick={goNext} aria-label="Siguiente" />
            </div>

            {/* ── Navegación de grupos ────────────────────────────────── */}
            {groupIdx > 0 && (
              <button
                onClick={() => { setGroupIdx((g) => g - 1); setStoryIdx(0); }}
                className="absolute left-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white text-sm"
              >
                ←
              </button>
            )}
            {groupIdx < groups.length - 1 && (
              <button
                onClick={() => { setGroupIdx((g) => g + 1); setStoryIdx(0); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white text-sm"
              >
                →
              </button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
