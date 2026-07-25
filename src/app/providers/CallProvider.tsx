import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from '../../shared/lib/supabase';
import { getLiveKitToken } from '../../features/voz/service';
import { initiateDmCall, endDmCall, rejectDmCall } from '../../features/personal/service';
import { useSession } from './SessionProvider';

// ── Types ──────────────────────────────────────────────────────────────────

/** Fases del ciclo de vida de una llamada. */
export type CallPhase =
  | 'idle'
  | 'ringing_in'   // recibiendo una llamada entrante
  | 'ringing_out'  // llamada saliente esperando respuesta
  | 'active';      // llamada activa en curso

export interface IncomingCall {
  callerId: string;
  callerName: string;
  callerAvatarUrl: string | null;
  roomName: string;
  hasVideo: boolean;
  convId: string;
}

export interface ActiveCall {
  token: string;
  serverUrl: string;
  roomName: string;
  hasVideo: boolean;
  otherId: string;
  otherName: string;
  otherAvatarUrl: string | null;
  convId: string;
  startedAt: number;
  /** true mientras esperamos que el receptor acepte (overlay muestra "Llamando…"). */
  isCalling: boolean;
}

export interface StartCallOpts {
  otherId: string;
  otherName: string;
  otherAvatarUrl: string | null;
  hasVideo: boolean;
  convId: string;
}

interface CallContextValue {
  phase: CallPhase;
  incoming: IncomingCall | null;
  active: ActiveCall | null;
  startCall: (opts: StartCallOpts) => Promise<void>;
  acceptCall: () => Promise<void>;
  rejectCall: () => Promise<void>;
  hangup: () => Promise<void>;
}

// ── Broadcast payload ──────────────────────────────────────────────────────

type SignalPayload =
  | { targetUserId: string; type: 'incoming'; callerId: string; callerName: string; callerAvatarUrl: string | null; roomName: string; hasVideo: boolean; convId: string }
  | { targetUserId: string; type: 'accepted' }
  | { targetUserId: string; type: 'rejected' }
  | { targetUserId: string; type: 'ended' }
  | { targetUserId: string; type: 'cancelled' };

// ── Constants ──────────────────────────────────────────────────────────────

/** Canal global de señalización de llamadas (Broadcast, no DB). */
const CALL_CHANNEL = 'unichat-call-signals';

/** Tiempo máximo de ring antes de cancelar automáticamente (ms). */
const RING_TIMEOUT_MS = 45_000;

// ── Context ────────────────────────────────────────────────────────────────

const CallContext = createContext<CallContextValue | undefined>(undefined);

// ── Provider ───────────────────────────────────────────────────────────────

export function CallProvider({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const myId = user?.id ?? null;

  const [phase,    setPhase]    = useState<CallPhase>('idle');
  const [incoming, setIncoming] = useState<IncomingCall | null>(null);
  const [active,   setActive]   = useState<ActiveCall | null>(null);

  // Refs para evitar closures stale en el handler de Realtime
  const phaseRef    = useRef<CallPhase>('idle');
  const incomingRef = useRef<IncomingCall | null>(null);
  const activeRef   = useRef<ActiveCall | null>(null);

  // Helpers que sincronizan ref + state
  const setPhaseSync = useCallback((p: CallPhase) => {
    phaseRef.current = p; setPhase(p);
  }, []);
  const setIncomingSync = useCallback((i: IncomingCall | null) => {
    incomingRef.current = i; setIncoming(i);
  }, []);
  const setActiveSync = useCallback((a: ActiveCall | null) => {
    activeRef.current = a; setActive(a);
  }, []);

  const timeoutRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const channelRef  = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const clearRingTimeout = useCallback(() => {
    if (timeoutRef.current) { clearTimeout(timeoutRef.current); timeoutRef.current = null; }
  }, []);

  // ── Sender ────────────────────────────────────────────────────────────────

  const sendSignal = useCallback(async (payload: SignalPayload) => {
    if (!channelRef.current) return;
    await channelRef.current.send({ type: 'broadcast', event: 'call_signal', payload });
  }, []);

  // ── Signal handler ────────────────────────────────────────────────────────

  const handleSignal = useCallback(async (payload: SignalPayload) => {
    if (!myId || payload.targetUserId !== myId) return;

    switch (payload.type) {

      case 'incoming': {
        // Si ya estamos en llamada, rechazar automáticamente (línea ocupada)
        if (phaseRef.current !== 'idle') {
          await sendSignal({ targetUserId: payload.callerId, type: 'rejected' });
          return;
        }
        setIncomingSync({
          callerId:        payload.callerId,
          callerName:      payload.callerName,
          callerAvatarUrl: payload.callerAvatarUrl,
          roomName:        payload.roomName,
          hasVideo:        payload.hasVideo,
          convId:          payload.convId,
        });
        setPhaseSync('ringing_in');
        clearRingTimeout();
        // Auto-limpiar si el llamador cancela sin enviar 'cancelled'
        timeoutRef.current = setTimeout(() => {
          if (phaseRef.current === 'ringing_in') {
            setPhaseSync('idle'); setIncomingSync(null);
          }
        }, RING_TIMEOUT_MS);
        break;
      }

      case 'accepted': {
        if (phaseRef.current !== 'ringing_out') return;
        clearRingTimeout();
        // Marcar llamada como activa (quitar overlay "Llamando…")
        if (activeRef.current) {
          setActiveSync({ ...activeRef.current, isCalling: false, startedAt: Date.now() });
        }
        setPhaseSync('active');
        break;
      }

      case 'rejected': {
        if (phaseRef.current !== 'ringing_out') return;
        clearRingTimeout();
        setPhaseSync('idle'); setActiveSync(null);
        break;
      }

      case 'cancelled': {
        if (phaseRef.current !== 'ringing_in') return;
        clearRingTimeout();
        setPhaseSync('idle'); setIncomingSync(null);
        break;
      }

      case 'ended': {
        clearRingTimeout();
        setPhaseSync('idle'); setActiveSync(null); setIncomingSync(null);
        break;
      }
    }
  }, [myId, sendSignal, clearRingTimeout, setPhaseSync, setIncomingSync, setActiveSync]);

  // ── Realtime Broadcast subscription ───────────────────────────────────────

  useEffect(() => {
    if (!myId) return;

    // Canal global compartido — filtramos por targetUserId en el handler
    const ch = supabase.channel(CALL_CHANNEL, {
      config: { broadcast: { self: false } },
    })
    .on('broadcast', { event: 'call_signal' }, ({ payload }) => {
      void handleSignal(payload as SignalPayload);
    })
    .subscribe();

    channelRef.current = ch;
    return () => { supabase.removeChannel(ch); channelRef.current = null; };
  }, [myId, handleSignal]);

  // ── API pública ───────────────────────────────────────────────────────────

  const startCall = useCallback(async (opts: StartCallOpts) => {
    if (!myId || phaseRef.current !== 'idle') return;
    const { otherId, otherName, otherAvatarUrl, hasVideo, convId } = opts;

    // Nombre de sala determinista — mismo para ambas partes sin coordinación
    const roomName = `unichat-dm-${[myId, otherId].sort().join('-')}`;
    const myName   = (user?.user_metadata?.['nombre'] as string | undefined)
                     ?? user?.email
                     ?? 'Usuario';

    setPhaseSync('ringing_out');
    try {
      const { token, url } = await getLiveKitToken(roomName, myName, myId);

      // Si el usuario canceló mientras obteníamos el token, abortar silenciosamente
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if ((phaseRef.current as CallPhase) !== 'ringing_out') return;

      setActiveSync({
        token, serverUrl: url, roomName, hasVideo,
        otherId, otherName, otherAvatarUrl: otherAvatarUrl ?? null,
        convId, startedAt: Date.now(), isCalling: true,
      });

      // Señal al receptor vía Realtime Broadcast
      await sendSignal({
        targetUserId:    otherId,
        type:            'incoming',
        callerId:        myId,
        callerName:      myName,
        callerAvatarUrl: null,      // el receptor verá iniciales hasta tener avatar del perfil
        roomName,
        hasVideo,
        convId,
      });

      // Escribir mensaje de historial en el chat (best-effort)
      initiateDmCall(convId, myId, hasVideo, roomName).catch(() => {});

      // Auto-cancelar si el receptor no responde
      clearRingTimeout();
      timeoutRef.current = setTimeout(async () => {
        if (phaseRef.current === 'ringing_out') {
          clearRingTimeout();
          setPhaseSync('idle'); setActiveSync(null);
          await sendSignal({ targetUserId: otherId, type: 'cancelled' });
        }
      }, RING_TIMEOUT_MS);

    } catch {
      setPhaseSync('idle'); setActiveSync(null);
    }
  }, [myId, user, sendSignal, clearRingTimeout, setPhaseSync, setActiveSync]);

  const acceptCall = useCallback(async () => {
    if (!myId || !incomingRef.current) return;
    const call = incomingRef.current;
    clearRingTimeout();

    const myName = (user?.user_metadata?.['nombre'] as string | undefined)
                   ?? user?.email ?? 'Usuario';

    try {
      const { token, url } = await getLiveKitToken(call.roomName, myName, myId);
      // Verificar que no se rechazó mientras esperábamos el token
      if (phaseRef.current !== 'ringing_in') return;
      setActiveSync({
        token, serverUrl: url, roomName: call.roomName, hasVideo: call.hasVideo,
        otherId: call.callerId, otherName: call.callerName,
        otherAvatarUrl: call.callerAvatarUrl,
        convId: call.convId, startedAt: Date.now(), isCalling: false,
      });
      setPhaseSync('active');
      setIncomingSync(null);
      await sendSignal({ targetUserId: call.callerId, type: 'accepted' });
    } catch {
      setPhaseSync('idle'); setActiveSync(null); setIncomingSync(null);
    }
  }, [myId, user, sendSignal, clearRingTimeout, setPhaseSync, setActiveSync, setIncomingSync]);

  const rejectCall = useCallback(async () => {
    if (!myId || !incomingRef.current) return;
    const call = incomingRef.current;
    clearRingTimeout();
    setPhaseSync('idle'); setIncomingSync(null);
    // Señal al llamador + historial
    await sendSignal({ targetUserId: call.callerId, type: 'rejected' });
    rejectDmCall(call.convId, myId).catch(() => {});
  }, [myId, sendSignal, clearRingTimeout, setPhaseSync, setIncomingSync]);

  const hangup = useCallback(async () => {
    if (!myId) return;
    const cur = activeRef.current;
    const wasPhase = phaseRef.current;
    clearRingTimeout();
    setPhaseSync('idle'); setActiveSync(null); setIncomingSync(null);

    if (!cur) return;

    if (wasPhase === 'ringing_out') {
      // Cancelar antes de que conteste
      await sendSignal({ targetUserId: cur.otherId, type: 'cancelled' });
    } else if (wasPhase === 'active') {
      // Colgar durante llamada activa
      const dur = Math.floor((Date.now() - cur.startedAt) / 1000);
      await sendSignal({ targetUserId: cur.otherId, type: 'ended' });
      endDmCall(cur.convId, myId, dur).catch(() => {});
    }
  }, [myId, sendSignal, clearRingTimeout, setPhaseSync, setActiveSync, setIncomingSync]);

  const value = useMemo<CallContextValue>(
    () => ({ phase, incoming, active, startCall, acceptCall, rejectCall, hangup }),
    [phase, incoming, active, startCall, acceptCall, rejectCall, hangup],
  );

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
}

export function useCall(): CallContextValue {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCall debe usarse dentro de <CallProvider />');
  return ctx;
}
