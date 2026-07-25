import type { CSSProperties, ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Logo } from '../../../shared/components/Logo';

const stagger = (i: number, base = 120, offset = 0): CSSProperties =>
  ({ '--uc-delay': `${offset + i * base}ms` } as CSSProperties);

const features: Array<{ title: string; desc: string }> = [
  {
    title: 'Comunicación organizada',
    desc: 'Conversaciones por carrera, ciclo, curso y grupo, automáticas.',
  },
  {
    title: 'Voz persistente',
    desc: 'Salas de voz y video que conservan estado durante todo el ciclo.',
  },
  {
    title: 'Académico · Personal',
    desc: 'Dos contextos en una sola interfaz, sin perder dónde estabas.',
  },
];

/**
 * Columna identitaria del layout dividido.
 * Marca, mensaje y tarjetas decorativas con hover suave + stagger de entrada.
 */
export function IdentityColumn() {
  return (
    <div className="relative hidden md:flex md:w-1/2 lg:w-[44%] flex-col justify-between overflow-hidden p-10 lg:p-14">
      {/* Fondo */}
      <div className="uc-halo" style={{ top: '-15%', left: '-10%', width: 460, height: 460, background: 'var(--c-primary)' }} />
      <div className="uc-halo" style={{ bottom: '-20%', right: '-15%', width: 520, height: 520, background: 'var(--c-secondary)', animationDelay: '-7s' }} />

      <motion.div
        layoutId="uc-logo"
        className="relative z-10 uc-stagger-in"
        style={stagger(0)}
        transition={{ type: 'spring', stiffness: 220, damping: 24 }}
      >
        <Logo size={56} />
      </motion.div>

      <div className="relative z-10 max-w-md">
        <h2 className="uc-stagger-in text-3xl lg:text-4xl font-semibold leading-tight" style={stagger(0, 120, 80)}>
          Tu vida universitaria,
          <br />
          <span className="gradient-text">en un solo lugar.</span>
        </h2>
        <p className="uc-stagger-in mt-5 text-[var(--c-text-muted)]" style={stagger(1, 120, 80)}>
          Mensajería en tiempo real, canales de voz por curso y un espacio personal para
          coordinar todo lo demás. Diseñado para estudiantes y docentes.
        </p>

        <ul className="mt-8 grid gap-3">
          {features.map((f, i) => (
            <li
              key={f.title}
              className="uc-stagger-in uc-card flex items-start gap-3 rounded-[var(--radius-md)] border border-white/5 bg-white/[0.025] px-4 py-3 backdrop-blur-sm"
              style={stagger(i, 110, 380)}
            >
              <CheckIcon />
              <div>
                <div className="text-sm font-semibold text-[var(--c-text)]">{f.title}</div>
                <div className="mt-0.5 text-xs text-[var(--c-text-muted)]">{f.desc}</div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative z-10 uc-stagger-in text-xs text-[var(--c-text-subtle)]" style={stagger(0, 120, 800)}>
        © {new Date().getFullYear()} UniChat — Ingeniería Web
      </div>
    </div>
  );
}

function CheckIcon(): ReactNode {
  return (
    <span className="mt-0.5 inline-flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[var(--c-primary-soft)] text-[var(--c-primary)]">
      <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
        <path d="M2 6.2L4.8 9 10 3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
