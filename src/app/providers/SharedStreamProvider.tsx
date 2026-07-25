import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

export type StreamKind = 'camera' | 'screen';

interface VoiceState {
  connected: boolean;
  channelName: string | null;
  courseName: string | null;
}

interface SharedStreamContextValue {
  stream: MediaStream | null;
  kind: StreamKind | null;
  source: string | null;

  startCamera: (source: string) => Promise<void>;
  startScreen: (source: string) => Promise<void>;
  stop: () => void;

  /* Estado de voz (mock — sin signaling real) */
  voice: VoiceState;
  joinVoice: (courseName: string, channelName: string) => void;
  leaveVoice: () => void;

  muted:    boolean;
  deafened: boolean;
  setMuted:    (v: boolean) => void;
  setDeafened: (v: boolean) => void;
}

const Ctx = createContext<SharedStreamContextValue | undefined>(undefined);

/**
 * Estado global de cámara/pantalla y voz.
 * Permite que el preview sobreviva a navegación entre rutas y que
 * el widget flotante (estilo Discord) lo muestre en cualquier pantalla.
 */
export function SharedStreamProvider({ children }: { children: ReactNode }) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [kind,   setKind]   = useState<StreamKind | null>(null);
  const [source, setSource] = useState<string | null>(null);

  const [voice, setVoice] = useState<VoiceState>({ connected: false, channelName: null, courseName: null });

  const [muted,    setMuted]    = useState(false);
  const [deafened, setDeafened] = useState(false);

  // Ref para acceder al stream actual sin capturarlo en closures (evita leaks)
  const streamRef = useRef<MediaStream | null>(null);
  streamRef.current = stream;

  // Detener tracks cuando el stream cambia o el componente se desmonta
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [stream]);

  // Limpiar al desmontar definitivamente
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setStream(null);
    setKind(null);
    setSource(null);
  }, []);

  const startCamera = useCallback(async (src: string) => {
    // Detener stream anterior antes de pedir uno nuevo
    streamRef.current?.getTracks().forEach((t) => t.stop());
    const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: !muted });
    setStream(s); setKind('camera'); setSource(src);
  }, [muted]);

  const startScreen = useCallback(async (src: string) => {
    // Detener stream anterior antes de pedir uno nuevo
    streamRef.current?.getTracks().forEach((t) => t.stop());
    const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    s.getVideoTracks()[0].onended = () => {
      setStream(null); setKind(null); setSource(null);
    };
    setStream(s); setKind('screen'); setSource(src);
  }, []);

  const joinVoice = useCallback((courseName: string, channelName: string) => {
    setVoice({ connected: true, courseName, channelName });
  }, []);

  const leaveVoice = useCallback(() => {
    setVoice({ connected: false, courseName: null, channelName: null });
  }, []);

  const value = useMemo<SharedStreamContextValue>(() => ({
    stream, kind, source,
    startCamera, startScreen, stop,
    voice, joinVoice, leaveVoice,
    muted, deafened, setMuted, setDeafened,
  }), [stream, kind, source, startCamera, startScreen, stop, voice, joinVoice, leaveVoice, muted, deafened]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSharedStream() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSharedStream debe usarse dentro de <SharedStreamProvider />');
  return v;
}
