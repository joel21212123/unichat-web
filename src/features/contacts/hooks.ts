import { useCallback, useEffect, useRef, useState } from 'react';
import { useSession } from '../../app/providers/SessionProvider';
import {
  fetchContacts,
  searchUsers,
  sendRequest,
  acceptRequest,
  rejectRequest,
  removeContact,
  silenceUser,
  unsilenceUser,
  setMyPresence,
  findOrCreateDm,
  subscribeToPresence,
  subscribeToContactChanges,
  type ContactUser,
  type EstadoPresencia,
} from './service';

export function useContacts() {
  const { user } = useSession();
  const [contacts, setContacts]   = useState<ContactUser[]>([]);
  const [loading, setLoading]     = useState(true);
  const [searchQ, setSearchQ]     = useState('');
  const [searchResults, setSearchResults] = useState<ContactUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy]           = useState<string | null>(null); // id de acción en curso

  // Ref para leer la lista de contactos desde callbacks de Realtime sin stale closure
  const contactsRef = useRef<ContactUser[]>([]);
  useEffect(() => { contactsRef.current = contacts; }, [contacts]);

  // Evita llamadas concurrentes a findOrCreateDm (race condition → DMs duplicados)
  const dmInFlight = useRef<Map<string, Promise<string | null>>>(new Map());

  // Carga inicial de contactos
  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await fetchContacts(user.id);
      setContacts(data);
    } catch { /* noop */ }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  // Marcar presencia del usuario como online
  useEffect(() => {
    if (!user) return;
    void setMyPresence(user.id, 'online');
    const onHide = () => { void setMyPresence(user.id, 'offline'); };
    window.addEventListener('beforeunload', onHide);
    return () => window.removeEventListener('beforeunload', onHide);
  }, [user]);

  /* ── Realtime: presencia de contactos ────────────────────────────────────
     Suscripción global a social.estado_usuario; filtra en JS para tocar solo
     los contactos del usuario actual. Se monta una vez y vive toda la sesión. */
  useEffect(() => {
    if (!user) return;
    return subscribeToPresence((userId, estado, lastSeenAt) => {
      setContacts((prev) => {
        const idx = prev.findIndex((c) => c.id === userId);
        if (idx === -1) return prev;          // no es un contacto → ignorar
        const next = [...prev];
        next[idx] = { ...next[idx], presencia: estado as EstadoPresencia, lastSeenAt };
        return next;
      });
    });
  }, [user]);

  /* ── Realtime: solicitudes de contacto ───────────────────────────────────
     Cualquier INSERT/UPDATE en social.contacto que involucre a este usuario
     dispara una recarga completa, que actualiza el badge de "Pendientes". */
  useEffect(() => {
    if (!user) return;
    return subscribeToContactChanges(user.id, () => { void load(); });
  }, [user, load]);

  // Búsqueda con debounce
  useEffect(() => {
    if (!searchQ.trim()) { setSearchResults([]); return; }
    if (!user) return;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchUsers(searchQ, user.id);
        setSearchResults(res);
      } catch { /* noop */ }
      finally { setSearching(false); }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQ, user]);

  // ─── Acciones ──────────────────────────────────────────────────────────

  const doSendRequest = useCallback(async (targetId: string) => {
    if (!user) return;
    // Obtener el nombre del remitente para personalizar la notificación
    const senderName = (user.user_metadata?.nombre as string | undefined) ?? undefined;
    setBusy(targetId);
    try {
      await sendRequest(user.id, targetId, senderName);
      await load();
      // Actualizar búsqueda en curso
      setSearchResults((prev) =>
        prev.map((u) => u.id === targetId ? { ...u, relacion: 'pendiente_enviada' } : u),
      );
    } finally { setBusy(null); }
  }, [user, load]);

  const doAccept = useCallback(async (solicitanteId: string) => {
    if (!user) return;
    setBusy(solicitanteId);
    try {
      await acceptRequest(user.id, solicitanteId);
      await load();
    } finally { setBusy(null); }
  }, [user, load]);

  const doReject = useCallback(async (solicitanteId: string) => {
    if (!user) return;
    setBusy(solicitanteId);
    try {
      await rejectRequest(user.id, solicitanteId);
      await load();
    } finally { setBusy(null); }
  }, [user, load]);

  const doRemove = useCallback(async (otherId: string) => {
    if (!user) return;
    setBusy(otherId);
    try {
      await removeContact(user.id, otherId);
      setContacts((prev) => prev.filter((c) => c.id !== otherId));
    } finally { setBusy(null); }
  }, [user]);

  const doSilence = useCallback(async (targetId: string, silenciar: boolean) => {
    if (!user) return;
    setBusy(targetId);
    try {
      if (silenciar) await silenceUser(user.id, targetId);
      else           await unsilenceUser(user.id, targetId);
      setContacts((prev) =>
        prev.map((c) => c.id === targetId ? { ...c, silenciado: silenciar } : c),
      );
    } finally { setBusy(null); }
  }, [user]);

  const doOpenDm = useCallback(async (otherId: string): Promise<string | null> => {
    if (!user) return null;
    // Deducir llamadas concurrentes para el mismo par: si ya hay una
    // en vuelo, devolver la misma promesa (evita crear DMs duplicados).
    const key = `${user.id}:${otherId}`;
    const existing = dmInFlight.current.get(key);
    if (existing) return existing;
    const promise = findOrCreateDm(user.id, otherId)
      .catch(() => null)
      .finally(() => { dmInFlight.current.delete(key); });
    dmInFlight.current.set(key, promise);
    return promise;
  }, [user]);

  return {
    contacts,
    loading,
    searchQ,
    setSearchQ,
    searchResults,
    searching,
    busy,
    doSendRequest,
    doAccept,
    doReject,
    doRemove,
    doSilence,
    doOpenDm,
    reload: load,
  };
}
