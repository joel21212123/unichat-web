import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSession } from '../../app/providers/SessionProvider';
import { showBrowserNotification } from '../../shared/lib/browserNotifications';
import { useAppContext } from '../../app/providers/ContextProvider';
import {
  fetchUsers,
  listConversationUsers,
  listMessages,
  listMyConversations,
  sendTextMessage,
  sendMediaMessage,
  sendPollMessage,
  sendStickerMessage,
  uploadChatMedia,
  subscribeToMessages,
  listReacciones,
  toggleReaccion,
  subscribeToReacciones,
  markMessagesRead,
  listReadBy,
  subscribeToLecturas,
  listVotos,
  votarEncuesta,
  subscribeToPollVotes,
  updateMessage,
  deleteMessage as softDeleteMessage,
  type Reaccion,
  type VotoInfo,
} from './service';
import { belongsTo } from './model';
import type { ChatMessage, ConversationListItem, ReplyInfo, UserMini } from './model';

interface AsyncList<T> {
  data: T[];
  loading: boolean;
  error: string | null;
}

const messageCache = new Map<string, ChatMessage[]>();

export function useConversations() {
  const { context } = useAppContext();
  const [state, setState] = useState<AsyncList<ConversationListItem>>({
    data: [], loading: true, error: null,
  });

  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await listMyConversations();
      setState({ data, loading: false, error: null });
    } catch (e) {
      setState({ data: [], loading: false, error: e instanceof Error ? e.message : 'Error' });
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const filtered = useMemo(
    () => state.data.filter((c) => belongsTo(c, context)),
    [state.data, context],
  );

  return { ...state, data: filtered, all: state.data, reload };
}

export function useMessages(conversationId: string | null) {
  const { user } = useSession();
  const [messages, setMessages]   = useState<ChatMessage[]>([]);
  const [users, setUsers]         = useState<Record<string, UserMini>>({});
  const [mentionUsers, setMentionUsers] = useState<UserMini[]>([]);
  const [loading, setLoading]     = useState(false);
  const [loadedConversationId, setLoadedConversationId] = useState<string | null>(null);
  const [sending, setSending]     = useState(false);
  const [scanning, setScanning]   = useState(false);
  const [error, setError]         = useState<string | null>(null);
  // emoji → [userId, ...]  por cada mensajeId
  const [reactions, setReactions] = useState<Record<string, Record<string, string[]>>>({});
  // mensajeId → [userId, ...]  (quién leyó cada mensaje mío)
  const [readBy, setReadBy]       = useState<Record<string, string[]>>({});
  // mensajeId → { opcionIdx, userId }[]  (votos de encuestas)
  const [votes, setVotes]         = useState<Record<string, VotoInfo[]>>({});
  const seenIds         = useRef<Set<string>>(new Set());
  // PERF-5: acumular IDs a marcar como leídos y hacer flush cada 600 ms.
  const pendingReadIds  = useRef<Set<string>>(new Set());
  const readFlushTimer  = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Ref para evitar que el efecto Realtime re-subscriba en cada cambio de users
  const usersRef        = useRef(users);

  /* ── Carga inicial ──────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!conversationId) {
      setMessages([]); setUsers({}); setMentionUsers([]); setReactions({}); setReadBy({});
      seenIds.current = new Set();
      setLoadedConversationId(null);
      return;
    }
    let active = true;
    const cached = messageCache.get(conversationId);
    if (cached) {
      setMessages(cached);
      seenIds.current = new Set(cached.map((row) => row.id));
      setLoadedConversationId(conversationId);
    }
    setLoading(!cached); setError(null);

    void listConversationUsers(conversationId)
      .then((members) => {
        if (!active) return;
        setMentionUsers(members);
        setUsers((current) => ({ ...current, ...Object.fromEntries(members.map((member) => [member.id, member])) }));
      })
      .catch(() => { if (active) setMentionUsers([]); });

    listMessages(conversationId)
      .then(async (rows) => {
        if (!active) return;
        seenIds.current = new Set(rows.map((r) => r.id));
        messageCache.set(conversationId, rows);
        setMessages(rows);

        const msgIds    = rows.map((r) => r.id);
        const pollIds   = rows.filter((r) => r.poll).map((r) => r.id);
        const senderIds = rows.map((r) => r.remitenteId).filter((x): x is string => !!x);
        const myMsgIds  = user ? rows.filter((r) => r.remitenteId === user.id).map((r) => r.id) : [];
        const otherIds  = user ? rows.filter((r) => r.remitenteId !== user.id).map((r) => r.id) : [];

        // Cada fetch independiente con su propio .catch para evitar que uno falle a los demás
        const results = await Promise.allSettled([
          // Perfiles de remitentes
          senderIds.length
            ? fetchUsers(senderIds).then((u) => { if (active) setUsers((p) => ({ ...p, ...u })); })
            : Promise.resolve(),

          // Reacciones de todos los mensajes
          listReacciones(msgIds).then((reacs) => {
            if (!active) return;
            const map: Record<string, Record<string, string[]>> = {};
            for (const r of reacs) {
              if (!map[r.mensajeId]) map[r.mensajeId] = {};
              if (!map[r.mensajeId][r.emoji]) map[r.mensajeId][r.emoji] = [];
              map[r.mensajeId][r.emoji].push(r.usuarioId);
            }
            setReactions(map);
          }),

          // Marcar como leídos los mensajes de otros
          user && otherIds.length
            ? markMessagesRead(otherIds, user.id, conversationId).catch(() => {})
            : Promise.resolve(),

          // readBy de mis propios mensajes (para mostrar ✓✓)
          myMsgIds.length
            ? listReadBy(myMsgIds).then((rb) => { if (active) setReadBy(rb); })
            : Promise.resolve(),

          // Votos de encuestas
          pollIds.length
            ? listVotos(pollIds).then((vs) => {
                if (!active) return;
                const map: Record<string, VotoInfo[]> = {};
                for (const v of vs) {
                  if (!map[v.mensajeId]) map[v.mensajeId] = [];
                  map[v.mensajeId].push(v);
                }
                setVotes(map);
              })
            : Promise.resolve(),
        ]);
        // Si TODAS fallaron, reportar error
        if (results.every((r) => r.status === 'rejected')) {
          throw new Error('No se pudieron cargar los datos del chat');
        }
      })
      .catch((e) => active && setError(e instanceof Error ? e.message : 'Error'))
      .finally(() => {
        if (active) {
          setLoadedConversationId(conversationId);
          setLoading(false);
        }
      });

    return () => { active = false; };
  }, [conversationId, user?.id]);

  /* Respaldo de sincronización: Realtime sigue siendo la vía principal.
     Se reconcilia al volver a la pestaña y cada 15 s solo mientras el chat está abierto. */
  useEffect(() => {
    if (!conversationId) return;
    let active = true;
    const reconcile = () => {
      if (document.visibilityState !== 'visible') return;
      void listMessages(conversationId).then((rows) => {
        if (!active) return;
        seenIds.current = new Set(rows.map((row) => row.id));
        messageCache.set(conversationId, rows);
        setMessages(rows);
      }).catch(() => {});
    };
    const timer = window.setInterval(reconcile, 15_000);
    document.addEventListener('visibilitychange', reconcile);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', reconcile);
    };
  }, [conversationId]);

  /* ── Realtime: mensajes nuevos ──────────────────────────────────────────── */
  usersRef.current = users; // Mantener ref actualizada sin provocar re-subscripción

  useEffect(() => {
    if (!conversationId) return;
    const off = subscribeToMessages(conversationId, async (m) => {
      if (seenIds.current.has(m.id)) return;
      seenIds.current.add(m.id);
      setMessages((prev) => [...prev, m]);

      if (m.remitenteId && !usersRef.current[m.remitenteId]) {
        const more = await fetchUsers([m.remitenteId]);
        setUsers((prev) => ({ ...prev, ...more }));
      }
      // Notificación de navegador para mensajes de otros
      if (user && m.remitenteId !== user.id) {
        const sender = usersRef.current[m.remitenteId ?? ''];
        const senderName = sender?.nombre ?? 'Mensaje nuevo';
        showBrowserNotification(senderName, m.text ?? '📎 Archivo', { tag: conversationId ?? undefined });
        // PERF-5: acumular IDs y hacer flush debounced para evitar una request por mensaje.
        pendingReadIds.current.add(m.id);
        if (readFlushTimer.current) clearTimeout(readFlushTimer.current);
        readFlushTimer.current = setTimeout(() => {
          const ids = [...pendingReadIds.current];
          pendingReadIds.current.clear();
          if (ids.length) markMessagesRead(ids, user.id, conversationId).catch(() => {});
        }, 600);
      }
    }, (updated) => {
      // Mensaje editado o eliminado via Realtime
      setMessages((prev) => prev.map((msg) =>
        msg.id === updated.id
          ? { ...msg, text: updated.text, editadoAt: updated.editadoAt, eliminadoAt: updated.eliminadoAt }
          : msg,
      ));
    });
    return () => {
      off();
      if (readFlushTimer.current) clearTimeout(readFlushTimer.current);
    };
  }, [conversationId, user]);

  /* ── Realtime: reacciones ───────────────────────────────────────────────── */
  useEffect(() => {
    if (!conversationId) return;
    return subscribeToReacciones(
      conversationId,
      (r: Reaccion) => {
        setReactions((prev) => {
          const msg = { ...(prev[r.mensajeId] ?? {}) };
          const existing = msg[r.emoji] ?? [];
          if (!existing.includes(r.usuarioId)) msg[r.emoji] = [...existing, r.usuarioId];
          return { ...prev, [r.mensajeId]: msg };
        });
      },
      (r: Reaccion) => {
        setReactions((prev) => {
          const msg = { ...(prev[r.mensajeId] ?? {}) };
          msg[r.emoji] = (msg[r.emoji] ?? []).filter((id) => id !== r.usuarioId);
          return { ...prev, [r.mensajeId]: msg };
        });
      },
    );
  }, [conversationId]);

  /* ── Realtime: lecturas ─────────────────────────────────────────────────── */
  useEffect(() => {
    if (!conversationId) return;
    return subscribeToLecturas(conversationId, (mensajeId, usuarioId) => {
      setReadBy((prev) => {
        const current = prev[mensajeId] ?? [];
        if (current.includes(usuarioId)) return prev;
        return { ...prev, [mensajeId]: [...current, usuarioId] };
      });
    });
  }, [conversationId]);

  /* ── Realtime: votos de encuestas ───────────────────────────────────────── */
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  useEffect(() => {
    if (!conversationId) return;
    return subscribeToPollVotes(
      conversationId,
      () => messagesRef.current.filter((m) => m.poll).map((m) => m.id),
      (v) => {
        setVotes((prev) => {
          const list = (prev[v.mensajeId] ?? []).filter((x) => x.usuarioId !== v.usuarioId);
          return { ...prev, [v.mensajeId]: [...list, v] };
        });
      },
    );
  }, [conversationId]);

  /* ── Envío de mensaje ───────────────────────────────────────────────────── */
  const send = useCallback(async (text: string, replyTo?: ReplyInfo, mentionIds: string[] = []) => {
    if (!conversationId || !user) return;
    const trimmed = text.trim();
    if (!trimmed) return;

    const optimistic: ChatMessage = {
      id: `tmp-${crypto.randomUUID()}`,
      conversacionId: conversationId,
      remitenteId: user.id,
      tipo: 'texto',
      text: trimmed,
      createdAt: new Date().toISOString(),
      pending: true,
      replyTo,
      mentionIds,
    };
    setMessages((prev) => [...prev, optimistic]);
    setSending(true);

    try {
      const real = await sendTextMessage(conversationId, user.id, trimmed, replyTo, mentionIds);
      seenIds.current.add(real.id);
      setMessages((prev) => prev.map((m) => (m.id === optimistic.id ? real : m)));
    } catch (e) {
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setError(e instanceof Error ? e.message : 'No se pudo enviar');
    } finally {
      setSending(false);
    }
  }, [conversationId, user]);

  /* ── Envío de archivo / media ───────────────────────────────────────────── */
  const sendMedia = useCallback(async (file: File) => {
    if (!conversationId || !user) return;
    setScanning(true);
    setError(null);

    // Mensaje optimista mientras escanea / sube
    const optimistic: ChatMessage = {
      id: `tmp-${crypto.randomUUID()}`,
      conversacionId: conversationId,
      remitenteId: user.id,
      tipo: 'documento',
      text: file.name,
      createdAt: new Date().toISOString(),
      pending: true,
    };
    setMessages((prev) => [...prev, optimistic]);

    try {
      const mediaInfo = await uploadChatMedia(
        file,
        conversationId,
        user.id,
        () => { setScanning(false); setSending(true); }, // escaneo terminó → ahora subiendo
      );
      const real = await sendMediaMessage(conversationId, user.id, mediaInfo);
      seenIds.current.add(real.id);
      setMessages((prev) => prev.map((m) => (m.id === optimistic.id ? real : m)));
    } catch (e) {
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setError(e instanceof Error ? e.message : 'No se pudo enviar el archivo');
    } finally {
      setScanning(false);
      setSending(false);
    }
  }, [conversationId, user]);

  /* ── Toggle reacción con actualización optimista ────────────────────────── */
  const toggleReaction = useCallback(async (mensajeId: string, emoji: string) => {
    if (!conversationId || !user) return;
    const userId = user.id;

    // Capturar snapshot ANTES del toggle para poder revertir si falla la BD
    let snapshot: string[] = [];

    setReactions((prev) => {
      const msg = { ...(prev[mensajeId] ?? {}) };
      const existing = msg[emoji] ?? [];
      snapshot = [...existing]; // guardar estado original
      msg[emoji] = existing.includes(userId)
        ? existing.filter((id) => id !== userId)
        : [...existing, userId];
      return { ...prev, [mensajeId]: msg };
    });

    // Persistir en BD; si falla, restaurar al snapshot (no re-togglear)
    const result = await toggleReaccion(mensajeId, userId, emoji, conversationId).catch(() => null);
    if (result === null) {
      setReactions((prev) => {
        const msg = { ...(prev[mensajeId] ?? {}) };
        msg[emoji] = snapshot; // restaurar estado original exacto
        return { ...prev, [mensajeId]: msg };
      });
    }
  }, [conversationId, user]);

  /* ── Crear encuesta ─────────────────────────────────────────────────────── */
  const sendPoll = useCallback(async (pregunta: string, opciones: string[]) => {
    if (!conversationId || !user) return;
    setSending(true);
    try {
      const real = await sendPollMessage(conversationId, user.id, pregunta, opciones);
      seenIds.current.add(real.id);
      setMessages((prev) => [...prev, real]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear la encuesta');
    } finally {
      setSending(false);
    }
  }, [conversationId, user]);

  /* ── Votar en encuesta ──────────────────────────────────────────────────── */
  const voteOnPoll = useCallback(async (mensajeId: string, opcionIdx: number) => {
    if (!user) return;
    // Actualización optimista
    setVotes((prev) => {
      const list = (prev[mensajeId] ?? []).filter((x) => x.usuarioId !== user.id);
      return { ...prev, [mensajeId]: [...list, { mensajeId, usuarioId: user.id, opcionIdx }] };
    });
    try {
      await votarEncuesta(mensajeId, user.id, opcionIdx);
    } catch {
      // Revertir si falla
      setVotes((prev) => {
        const list = (prev[mensajeId] ?? []).filter((x) => x.usuarioId !== user.id);
        return { ...prev, [mensajeId]: list };
      });
    }
  }, [user]);

  /* ── Enviar sticker ─────────────────────────────────────────────────────── */
  const sendSticker = useCallback(async (
    stickerId: string,
    packId: string,
    imagenUrl: string,
    nombre?: string,
  ) => {
    if (!conversationId || !user) return;
    setSending(true);
    try {
      const real = await sendStickerMessage(conversationId, user.id, stickerId, packId, imagenUrl, nombre);
      seenIds.current.add(real.id);
      setMessages((prev) => [...prev, real]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar el sticker');
    } finally {
      setSending(false);
    }
  }, [conversationId, user]);

  /* ── Editar mensaje ─────────────────────────────────────────────────────── */
  const editMessage = useCallback(async (mensajeId: string, newText: string) => {
    if (!user) return;
    try {
      await updateMessage(mensajeId, user.id, newText);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo editar el mensaje');
    }
  }, [user]);

  /* ── Eliminar mensaje (soft delete) ──────────────────────────────────────── */
  const deleteMessage = useCallback(async (mensajeId: string) => {
    if (!user) return;
    try {
      await softDeleteMessage(mensajeId, user.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo eliminar el mensaje');
    }
  }, [user]);

  const messagesLoading = loading || Boolean(conversationId && loadedConversationId !== conversationId);
  return { messages, users, mentionUsers, loading: messagesLoading, sending, scanning, error, send, sendMedia, sendPoll, sendSticker, editMessage, deleteMessage, reactions, readBy, toggleReaction, votes, voteOnPoll };
}
