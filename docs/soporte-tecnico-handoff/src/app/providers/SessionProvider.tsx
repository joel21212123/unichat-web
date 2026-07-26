import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, db } from '../../shared/lib/supabase';
import { isInstitutionalEmail } from '../../features/auth/model';
import type { Rol } from '../../shared/types/database';

export type NivelAdmin = 'universitario' | 'general';

interface SessionContextValue {
  session:               Session | null;
  user:                  User | null;
  loading:               boolean;
  /** true mientras se carga el perfil desde la BD (nivel_admin + institutional_verified).
   *  RedirectIfAuth espera a que sea false antes de decidir la ruta de destino. */
  loadingProfile:        boolean;
  nivelAdmin:            NivelAdmin | null;
  /** Rol base del usuario (identity.usuario_base.rol). Usado para el guard de Soporte Técnico. */
  rol:                   Rol | null;
  /** true si el usuario verificó su correo institucional.
   *  Fuente principal: columna institutional_email_verified en identity.perfil_usuario.
   *  Fallback: localStorage (pre-migración o sin conexión). */
  institutionalVerified: boolean;
  signOut:               () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

interface ProfileData {
  nivelAdmin:            NivelAdmin | null;
  rol:                   Rol | null;
  institutionalVerified: boolean;
}

/** Lee el perfil completo del usuario desde la BD (fuente de verdad). */
async function fetchProfile(user: User): Promise<ProfileData> {
  const authInstitutionalVerified =
    !!user.email &&
    isInstitutionalEmail(user.email) &&
    !!(user.email_confirmed_at || user.confirmed_at);

  try {
    const [{ data }, { data: baseData }] = await Promise.all([
      db('identity')
        .from('perfil_usuario')
        .select('nivel_admin, institutional_email_verified')
        .eq('user_id', user.id)
        .single(),
      db('identity')
        .from('usuario_base')
        .select('rol')
        .eq('id', user.id)
        .single(),
    ]);
    if (authInstitutionalVerified && data?.institutional_email_verified !== true) {
      db('identity')
        .from('perfil_usuario')
        .upsert({
          user_id: user.id,
          institutional_email_verified: true,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' })
        .then(() => {}, () => {});
    }
    return {
      nivelAdmin: (data?.nivel_admin as NivelAdmin) ?? null,
      rol: (baseData?.rol as Rol) ?? null,
      // La columna puede no existir antes de aplicar la migración → null se trata como false
      institutionalVerified: data?.institutional_email_verified === true || authInstitutionalVerified,
    };
  } catch { /* noop */ }
  return { nivelAdmin: null, rol: null, institutionalVerified: authInstitutionalVerified };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session,               setSession]               = useState<Session | null>(null);
  const [nivelAdmin,            setNivelAdmin]            = useState<NivelAdmin | null>(null);
  const [rol,                   setRol]                   = useState<Rol | null>(null);
  const [institutionalVerified, setInstitutionalVerified] = useState(false);
  // loading bloquea mientras esperamos la sesión inicial (no el perfil)
  const [loading,        setLoading]        = useState(true);
  // loadingProfile bloquea hasta que nivel_admin + institutional_verified estén disponibles
  const [loadingProfile, setLoadingProfile] = useState(true);
  const mountedRef = useRef(true);

  /** Carga el perfil en background. No bloquea la navegación principal. */
  const loadProfile = useCallback(async (user: User) => {
    const profile = await fetchProfile(user);
    if (!mountedRef.current) return;
    setNivelAdmin(profile.nivelAdmin);
    setRol(profile.rol);
    setInstitutionalVerified(profile.institutionalVerified);
    setLoadingProfile(false);
    if (profile.nivelAdmin) {
      try { localStorage.setItem('unichat.inst_email_verified', '1'); } catch { /* noop */ }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    // Timer de seguridad: si getSession no responde en 8s desbloquear igualmente
    const safetyTimer = setTimeout(() => {
      if (mountedRef.current) {
        setLoading(false);
        setLoadingProfile(false);
      }
    }, 8000);

    // 1. Obtener sesión inicial (HTTP, no WebSocket — funciona aunque Opera GX bloquee WS)
    supabase.auth.getSession().then(({ data }) => {
      clearTimeout(safetyTimer);
      if (!mountedRef.current) return;
      setSession(data.session);
      setLoading(false);
      if (data.session?.user) {
        loadProfile(data.session.user);
      } else {
        // Sin sesión activa: no hay perfil que cargar
        setLoadingProfile(false);
      }
    }).catch(() => {
      clearTimeout(safetyTimer);
      if (mountedRef.current) {
        setLoading(false);
        setLoadingProfile(false);
      }
    });

    // 2. Escuchar cambios futuros de auth (refresh de token, signIn, signOut…)
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!mountedRef.current) return;
      setSession(newSession);
      if (newSession?.user) {
        setLoadingProfile(true); // Resetear mientras se recarga el perfil actualizado
        loadProfile(newSession.user);
      } else {
        setNivelAdmin(null);
        setRol(null);
        setInstitutionalVerified(false);
        setLoadingProfile(false);
      }
    });

    // 3. Refrescar perfil cuando el usuario vuelve a la pestaña.
    //    Hace que cambios de rol aplicados por el admin tomen efecto
    //    sin necesidad de cerrar sesión.
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      supabase.auth.getSession().then(({ data }) => {
        if (!mountedRef.current || !data.session?.user) return;
        loadProfile(data.session.user);
      }).catch(() => {});
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      mountedRef.current = false;
      clearTimeout(safetyTimer);
      sub.subscription.unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    // Forzar limpieza local inmediatamente — no depender de onAuthStateChange
    // (Opera GX puede bloquear el WebSocket y el evento nunca llega)
    try {
      await supabase.auth.signOut();
    } catch { /* noop — limpiamos de todas formas */ }
    if (mountedRef.current) {
      setSession(null);
      setNivelAdmin(null);
      setRol(null);
      setInstitutionalVerified(false);
      setLoadingProfile(false);
    }
  }, []);

  const value = useMemo<SessionContextValue>(() => ({
    session,
    user:                  session?.user ?? null,
    loading,
    loadingProfile,
    nivelAdmin,
    rol,
    institutionalVerified,
    signOut,
  }), [session, loading, loadingProfile, nivelAdmin, rol, institutionalVerified, signOut]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession debe usarse dentro de <SessionProvider />');
  return ctx;
}
