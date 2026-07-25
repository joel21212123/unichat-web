import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useSession } from './SessionProvider';

export type AppContext = 'academico' | 'personal';

interface ContextValue {
  context: AppContext;
  setContext: (next: AppContext) => void;
  toggle: () => void;
}

const Ctx = createContext<ContextValue | undefined>(undefined);

const STORAGE_KEY = 'unichat.context';

function safeGetItem(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function safeSetItem(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* noop */ }
}

export function AppContextProvider({ children }: { children: ReactNode }) {
  const { institutionalVerified } = useSession();
  const autoSwitchedRef = useRef(false);

  // Por defecto: entorno personal (más seguro si no hay entorno académico)
  const [context, setContextState] = useState<AppContext>(() => {
    const saved = safeGetItem(STORAGE_KEY) as AppContext | null;
    // Si el usuario ya eligió antes, respetar su preferencia
    if (saved === 'academico' || saved === 'personal') return saved;
    // Sin preferencia guardada: personal por defecto
    return 'personal';
  });

  // Auto-cambiar a académico si el usuario tiene email institucional verificado
  useEffect(() => {
    if (autoSwitchedRef.current) return;
    if (institutionalVerified && context === 'personal') {
      // Solo auto-cambiar si no hay preferencia explícita guardada
      const saved = safeGetItem(STORAGE_KEY);
      if (!saved) {
        setContextState('academico');
        autoSwitchedRef.current = true;
      }
    }
  }, [institutionalVerified, context]);

  useEffect(() => {
    document.body.dataset.context = context;
    safeSetItem(STORAGE_KEY, context);
  }, [context]);

  const setContext = useCallback((next: AppContext) => {
    autoSwitchedRef.current = true; // El usuario eligió manualmente
    setContextState(next);
  }, []);
  const toggle = useCallback(
    () => setContextState((c) => (c === 'academico' ? 'personal' : 'academico')),
    [],
  );

  const value = useMemo(() => ({ context, setContext, toggle }), [context, setContext, toggle]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppContext() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAppContext debe usarse dentro de <AppContextProvider />');
  return ctx;
}
