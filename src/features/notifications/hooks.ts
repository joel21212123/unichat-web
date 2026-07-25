import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSession } from '../../app/providers/SessionProvider';
import {
  listNotifications,
  markAsRead,
  markAllAsRead,
  subscribeToNotifications,
  type Notificacion,
} from './service';

export function useNotifications() {
  const { user } = useSession();
  const [items, setItems]     = useState<Notificacion[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    try {
      const data = await listNotifications();
      setItems(data);
    } catch { /* noop */ }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  /* Realtime: agregar nuevas notificaciones al tope de la lista */
  useEffect(() => {
    if (!user) return;
    const off = subscribeToNotifications(user.id, (n) => {
      setItems((prev) => [n, ...prev]);
    });
    return off;
  }, [user]);

  const unreadCount = useMemo(() => items.filter((n) => !n.leida).length, [items]);

  const markRead = useCallback(async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, leida: true } : n)));
    await markAsRead(id);
  }, []);

  const markAllRead = useCallback(async () => {
    if (!user) return;
    setItems((prev) => prev.map((n) => ({ ...n, leida: true })));
    await markAllAsRead(user.id);
  }, [user]);

  return { items, loading, unreadCount, markRead, markAllRead };
}
