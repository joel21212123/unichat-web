import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Logo } from '../../../shared/components/Logo';
import { Button } from '../../../shared/components/Button';
import { hasSeenIntro, markIntroSeen } from '../hooks';

export function WelcomePage() {
  const navigate = useNavigate();

  /* Evitar flash: check síncrono antes del render. */
  const alreadySeen = useMemo(() => hasSeenIntro(), []);

  if (alreadySeen) return <Navigate to="/auth" replace />;

  const handleEnter = () => {
    markIntroSeen();
    navigate('/auth');
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[var(--c-bg)]">
      {/* Halos animados */}
      <div className="uc-halo" style={{ top: '-12%', left: '-8%', width: 520, height: 520, background: 'var(--c-primary)' }} />
      <div className="uc-halo" style={{ bottom: '-15%', right: '-10%', width: 600, height: 600, background: 'var(--c-secondary)', animationDelay: '-5s' }} />
      <div className="uc-halo" style={{ top: '40%', right: '20%', width: 320, height: 320, background: 'var(--c-primary)', opacity: 0.25, animationDelay: '-9s' }} />

      {/* Contenido */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
        <Logo size={120} animated />

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55, duration: 0.7 }}
          className="mt-10 text-5xl md:text-7xl font-bold tracking-tight"
        >
          <span
            className="gradient-text inline-block"
            style={{
              backgroundSize: '200% 200%',
              animation: 'uc-gradient-shift 6s ease infinite',
            }}
          >
            UniChat
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.85, duration: 0.7 }}
          className="mt-5 max-w-xl text-base md:text-lg text-[var(--c-text-muted)]"
        >
          La plataforma universitaria de comunicación.
          Conecta tu vida académica y personal en un solo lugar — chat, voz y comunidad.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.15, duration: 0.6 }}
          className="mt-10"
        >
          <Button size="lg" onClick={handleEnter}>
            Comenzar
          </Button>
        </motion.div>
      </main>

      <footer className="relative z-10 pb-8 text-center text-xs text-[var(--c-text-subtle)]">
        <Link to="/terminos" className="transition-colors hover:text-[var(--c-primary)]">
          Términos y Condiciones
        </Link>
        <span className="mx-2">·</span>
        <Link to="/privacidad" className="transition-colors hover:text-[var(--c-primary)]">
          Política de Privacidad
        </Link>
        <span className="mx-2">·</span>
        UniChat · {new Date().getFullYear()}
      </footer>
    </div>
  );
}
