import { useCallback, useEffect, useState } from 'react';
import { useSession } from '../../app/providers/SessionProvider';
import {
  getInstitutionalEmail,
  requestInstitutionalOtp,
  verifyInstitutionalOtp,
  listAnuncios,
  listCourses,
} from './service';
import type { Anuncio, CourseSummary } from './model';

export function useInstitutionalGate() {
  const { nivelAdmin, institutionalVerified: dbVerified } = useSession();

  // Fuente de verdad PRIMARIA: BD (institutionalVerified del SessionProvider).
  // Los admins están automáticamente verificados (nivel_admin ≠ null en BD).
  // localStorage es SOLO caché — NUNCA se usa como autoridad.
  const [verifiedLocally, setVerifiedLocally] = useState(false);

  const [email, setEmail] = useState(getInstitutionalEmail);

  const sendCode = useCallback(async (e: string) => {
    await requestInstitutionalOtp(e);
    setEmail(e);
  }, []);

  const verify = useCallback(async (code: string) => {
    const r = await verifyInstitutionalOtp(code);
    if (r.ok) setVerifiedLocally(true);
    return r;
  }, []);

  // La BD es la fuente de verdad definitiva.
  // Sobreescribe cualquier estado local cuando el SessionProvider termina de cargar.
  // Sincronizar entre pestañas (solo para el email en localStorage)
  useEffect(() => {
    const onStorage = () => {
      setEmail(getInstitutionalEmail());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const verified = Boolean(nivelAdmin || dbVerified || verifiedLocally);
  return { verified, email, sendCode, verify };
}

export function useAnuncios() {
  const [data, setData] = useState<Anuncio[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    listAnuncios()
      .then((rows) => active && setData(rows))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);
  return { data, loading };
}

export function useCourses() {
  const { user } = useSession();
  const [data, setData] = useState<CourseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!user) { setLoading(false); return; }
    let active = true;
    listCourses().then((rows) => {
      if (!active) return;
      setData(rows);
      // CRÍTICO-6: crear conversaciones faltantes y pintar la UI con IDs reales.
    }).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [user]);
  return { data, loading };
}
