import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { IdentityColumn } from '../components/IdentityColumn';
import { LoginPanel } from '../components/LoginPanel';
import { RegisterPanel } from '../components/RegisterPanel';
import { FloatingSquaresCanvas } from '../components/FloatingSquaresCanvas';
import { LoginIntro } from '../components/LoginIntro';

type Mode = 'login' | 'register';

/**
 * Layout dividido. El switch login↔registro es un deslizamiento horizontal
 * dentro del mismo contenedor (no navegación de páginas).
 */
export function AuthPage() {
  const [mode, setMode] = useState<Mode>('login');
  const [showIntro, setShowIntro] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen bg-[var(--c-bg)]">
      <IdentityColumn />

      <main className="relative flex flex-1 items-center justify-center overflow-hidden p-6 md:p-10">
        {/* Canvas decorativo detrás del formulario */}
        <FloatingSquaresCanvas />

        <div className="relative z-10 flex w-full max-w-sm items-center justify-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mode}
              initial={{ x: mode === 'login' ? -40 : 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: mode === 'login' ? 40 : -40, opacity: 0 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="w-full"
            >
              {mode === 'login' ? (
                <LoginPanel
                  onSwitchToRegister={() => setMode('register')}
                  onLoginSuccess={() => setShowIntro(true)}
                />
              ) : (
                <RegisterPanel onSwitchToLogin={() => setMode('login')} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {showIntro && <LoginIntro onDone={() => navigate('/app', { replace: true })} />}
    </div>
  );
}
