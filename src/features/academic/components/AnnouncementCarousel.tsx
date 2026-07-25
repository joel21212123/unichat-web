import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, MegaphoneIcon } from '../../../shared/components/Icon';
import type { Anuncio } from '../model';

function isVideoUrl(url: string) {
  return /\.(mp4|webm|mov|qt)(\?.*)?$/i.test(url);
}

interface Props {
  items: Anuncio[];
  loading?: boolean;
  /** Auto-rotación en ms (0 = desactivada). */
  intervalMs?: number;
}

/**
 * Carrusel hero de anuncios institucionales — moderno, con gradiente animado,
 * crossfade + parallax sutil y barra de progreso del auto-advance.
 * Vanilla CSS + JS (sin librerías).
 */
export function AnnouncementCarousel({ items, loading, intervalMs = 7000 }: Props) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const safeItems = useMemo(() => items.filter(Boolean), [items]);
  const count = safeItems.length;

  /* Auto-advance */
  useEffect(() => {
    if (paused || count < 2 || !intervalMs) return;
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % count), intervalMs);
    return () => window.clearTimeout(t);
  }, [index, paused, count, intervalMs]);

  /* Pausa al perder foco para no acumular timeouts */
  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  if (loading) {
    return <div className="h-[340px] animate-pulse rounded-[var(--radius-xl)] bg-[var(--c-bg-raised)]" />;
  }
  if (!count) {
    return (
      <div className="flex h-[200px] items-center justify-center rounded-[var(--radius-xl)] border border-dashed border-[var(--c-border)] bg-[var(--c-bg-soft)] text-sm text-[var(--c-text-muted)]">
        Aún no hay anuncios institucionales.
      </div>
    );
  }

  const prev = () => setIndex((i) => (i - 1 + count) % count);
  const next = () => setIndex((i) => (i + 1) % count);

  return (
    <section
      ref={containerRef}
      className="uc-carousel relative overflow-hidden rounded-[var(--radius-xl)] border border-[var(--c-border)] bg-[var(--c-bg-soft)]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-6 pt-5">
        <div className="flex items-center gap-2 text-sm font-semibold tracking-wide text-[var(--c-primary)]">
          <MegaphoneIcon size={18} />
          Anuncios Institucionales
        </div>
        <div className="text-xs text-[var(--c-text-subtle)]">
          {index + 1} / {count}
        </div>
      </div>

      {/* Slides — render todas, crossfade vía opacity */}
      <div className="relative mx-5 mt-4 mb-5 h-[300px] overflow-hidden rounded-[var(--radius-lg)] sm:h-[340px]">
        {safeItems.map((a, i) => (
          <Slide key={a.id} item={a} active={i === index} />
        ))}

        {/* Controles */}
        <button
          aria-label="Anterior"
          onClick={prev}
          className="uc-carousel-nav left-3"
        >
          <ChevronLeftIcon size={18} />
        </button>
        <button
          aria-label="Siguiente"
          onClick={next}
          className="uc-carousel-nav right-3"
        >
          <ChevronRightIcon size={18} />
        </button>
      </div>

      {/* Dots + progress */}
      <div className="flex items-center justify-between gap-4 px-6 pb-5">
        <div className="flex gap-1.5">
          {safeItems.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              className={[
                'h-1.5 rounded-full transition-all',
                i === index ? 'w-7 bg-[var(--c-primary)]' : 'w-1.5 bg-[var(--c-border-strong)] hover:bg-[var(--c-text-subtle)]',
              ].join(' ')}
              aria-label={`Slide ${i + 1}`}
            />
          ))}
        </div>

        <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-[var(--c-border)]">
          <div
            className="absolute left-0 top-0 h-full bg-gradient-to-r from-[var(--c-primary)] to-[var(--c-secondary)]"
            style={{
              width: '100%',
              transformOrigin: 'left',
              animation: paused ? 'none' : `uc-carousel-progress ${intervalMs}ms linear forwards`,
              animationPlayState: paused ? 'paused' : 'running',
            }}
            key={`${index}-${paused}`}
          />
        </div>
      </div>
    </section>
  );
}

function MediaPanel({ item, active }: { item: Anuncio; active: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [mediaFailed, setMediaFailed] = useState(false);

  useEffect(() => {
    setMediaFailed(false);
  }, [item.imageUrl]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (active) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
      vid.currentTime = 0;
    }
  }, [active]);

  const bg = item.gradient ?? 'linear-gradient(135deg, var(--c-primary), var(--c-secondary))';

  if (item.imageUrl && !mediaFailed && isVideoUrl(item.imageUrl)) {
    return (
      <div className="relative overflow-hidden" style={{ background: bg }}>
        <video
          ref={videoRef}
          src={item.imageUrl}
          onError={() => setMediaFailed(true)}
          muted
          loop
          playsInline
          className="absolute inset-0 h-full w-full object-cover"
        />
        {/* overlay sutil para legibilidad */}
        <div className="absolute inset-0 bg-black/20" />
      </div>
    );
  }

  if (item.imageUrl && !mediaFailed) {
    return (
      <div className="relative overflow-hidden" style={{ background: bg }}>
        <img
          src={item.imageUrl}
          alt=""
          onError={() => setMediaFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
          draggable={false}
        />
        <div className="absolute inset-0 bg-black/10" />
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden" style={{ background: bg }}>
      <div className="uc-halo" style={{ top: '-20%', left: '-10%', width: 380, height: 380, background: 'rgba(255,255,255,0.18)' }} />
      <div className="uc-halo" style={{ bottom: '-25%', right: '-15%', width: 420, height: 420, background: 'rgba(0,0,0,0.4)', animationDelay: '-6s' }} />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <radialGradient id={`uc-ring-${item.id}`} cx="50%" cy="50%" r="50%">
            <stop offset="60%" stopColor="transparent" />
            <stop offset="80%" stopColor="rgba(255,255,255,0.15)" />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>
        </defs>
        <circle cx="300" cy="300" r="220" fill={`url(#uc-ring-${item.id})`} />
        <circle cx="300" cy="300" r="160" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1" strokeDasharray="2 6" />
      </svg>
    </div>
  );
}

function Slide({ item, active }: { item: Anuncio; active: boolean }) {
  return (
    <article
      className={[
        'absolute inset-0 grid grid-cols-1 md:grid-cols-[1.4fr_1fr] transition-opacity duration-700',
        active ? 'opacity-100' : 'pointer-events-none opacity-0',
      ].join(' ')}
      aria-hidden={!active}
    >
      <MediaPanel item={item} active={active} />

      {/* Texto */}
      <div className="flex flex-col justify-between p-6 md:p-7">
        <div>
          <span className="inline-flex items-center rounded-full bg-[var(--c-primary-soft)] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-primary)]">
            {item.tag ?? item.audiencia.toUpperCase()}
          </span>
          <h3 className="mt-3 text-2xl font-bold leading-tight md:text-3xl">
            <span className="gradient-text">{item.titulo}</span>
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-[var(--c-text-muted)] line-clamp-5">
            {item.contenido}
          </p>
        </div>
        <div className="mt-5 flex items-center gap-2 text-xs text-[var(--c-text-subtle)]">
          <span>📅 Publicado {new Date(item.publishedAt).toLocaleDateString('es-PE', {
            day: 'numeric', month: 'long', year: 'numeric',
          })}</span>
        </div>
      </div>
    </article>
  );
}
