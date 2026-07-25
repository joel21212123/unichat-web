import { useEffect, useRef } from 'react';

interface Square {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  alpha: number;
  hue: number; // 0..1 entre primary y secondary
}

/**
 * Canvas decorativo: cuadros/rectángulos pequeños flotando con leve rotación,
 * deriva pseudoaleatoria y colores muestreados de las CSS variables del tema.
 * Vanilla JS (sin dependencias). pointer-events: none, z-index < formulario.
 */
export function FloatingSquaresCanvas({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0, h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let raf = 0;
    let squares: Square[] = [];
    let primary = '168, 85, 247';
    let secondary = '236, 72, 153';

    const sampleColors = () => {
      const cs = getComputedStyle(canvas);
      const p = cs.getPropertyValue('--c-primary').trim();
      const s = cs.getPropertyValue('--c-secondary').trim();
      primary   = hexToRgb(p)   ?? primary;
      secondary = hexToRgb(s)   ?? secondary;
    };

    const spawn = () => {
      const target = Math.max(18, Math.min(48, Math.floor((w * h) / 22000)));
      squares = Array.from({ length: target }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 6 + Math.random() * 28,
        vx: (Math.random() - 0.5) * 0.28,
        vy: (Math.random() - 0.5) * 0.28,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.0045,
        alpha: 0.04 + Math.random() * 0.10,
        hue: Math.random(),
      }));
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width  = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sampleColors();
      spawn();
    };

    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      for (const s of squares) {
        s.x += s.vx;
        s.y += s.vy;
        s.rot += s.vrot;

        // Wrap suave (sin "saltos" visibles)
        if (s.x < -40) s.x = w + 40;
        else if (s.x > w + 40) s.x = -40;
        if (s.y < -40) s.y = h + 40;
        else if (s.y > h + 40) s.y = -40;

        const rgb = s.hue > 0.55 ? secondary : primary;

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.fillStyle   = `rgba(${rgb}, ${s.alpha})`;
        ctx.strokeStyle = `rgba(${rgb}, ${Math.min(0.22, s.alpha * 1.8)})`;
        ctx.lineWidth   = 1;
        ctx.fillRect(-s.size / 2, -s.size / 2, s.size, s.size);
        ctx.strokeRect(-s.size / 2, -s.size / 2, s.size, s.size);
        ctx.restore();
      }
      raf = requestAnimationFrame(tick);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}

function hexToRgb(hex: string): string | null {
  const m = hex.match(/^#([0-9a-f]{6}|[0-9a-f]{3})$/i);
  if (!m) return null;
  let v = m[1];
  if (v.length === 3) v = v.split('').map((c) => c + c).join('');
  const n = parseInt(v, 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}
