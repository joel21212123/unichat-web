import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LiveKitRoom, RoomAudioRenderer, StartAudio, useLocalParticipant, useTracks,
} from '@livekit/components-react';
import { Track } from 'livekit-client';
import { MicIcon, PhoneIcon, VideoIcon } from '../../../shared/components/Icon';
import { Avatar } from '../../../shared/components/Avatar';
import { VideoTile, type VideoTileTrackRef } from '../../voz/VideoTile';

interface Props {
  token: string;
  serverUrl: string;
  roomName: string;
  otherName: string;
  otherAvatarUrl?: string | null;
  hasVideo: boolean;
  isCalling?: boolean;
  onHangup: () => void;
}

const LS_MIC = 'unichat.mic';
const LS_CAM = 'unichat.cam';

export function DmCallOverlay({ token, serverUrl, otherName, otherAvatarUrl, hasVideo, isCalling, onHangup }: Props) {
  const [minimized, setMinimized] = useState(false);
  const videoMode = hasVideo && !minimized;
  return (
    <div className={[
      'fixed z-50 overflow-hidden border border-[var(--c-border)] bg-[var(--c-bg)] shadow-2xl transition-[width,height,border-radius] duration-300',
      minimized
        ? 'bottom-4 right-4 h-14 w-52 rounded-[var(--radius-xl)]'
        : videoMode
          ? 'inset-0 h-[100dvh] w-screen rounded-none md:inset-4 md:h-[calc(100dvh-2rem)] md:w-[calc(100vw-2rem)] md:rounded-2xl'
          : 'bottom-4 right-4 h-52 w-[calc(100vw-2rem)] max-w-sm rounded-[var(--radius-xl)]',
    ].join(' ')}>
      <LiveKitRoom token={token} serverUrl={serverUrl} connect audio video={hasVideo} onDisconnected={onHangup} style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
        <RoomAudioRenderer />
        <StartAudio label="Activar audio" className="absolute left-1/2 top-2 z-50 -translate-x-1/2 rounded bg-[var(--c-primary)] px-3 py-1 text-xs text-white" />
        <CallUI otherName={otherName} otherAvatarUrl={otherAvatarUrl} isCalling={isCalling} minimized={minimized} hasVideo={hasVideo} onMinimize={() => setMinimized((value) => !value)} onHangup={onHangup} />
      </LiveKitRoom>
    </div>
  );
}

function CallUI({ otherName, otherAvatarUrl, isCalling, minimized, hasVideo, onMinimize, onHangup }: {
  otherName: string;
  otherAvatarUrl?: string | null;
  isCalling?: boolean;
  minimized: boolean;
  hasVideo: boolean;
  onMinimize: () => void;
  onHangup: () => void;
}) {
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();
  const [elapsed, setElapsed] = useState(0);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimer = useRef<number | null>(null);
  const cameraRefs = useTracks([{ source: Track.Source.Camera, withPlaceholder: false }], { onlySubscribed: false });
  const localVideo = cameraRefs.find((ref) => ref.participant.sid === localParticipant.sid);
  const remoteVideo = cameraRefs.find((ref) => ref.participant.sid !== localParticipant.sid);

  useEffect(() => {
    const timer = window.setInterval(() => setElapsed((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setControlsVisible(false), 3500);
  }, []);

  useEffect(() => {
    if (!hasVideo || minimized) return;
    hideTimer.current = window.setTimeout(() => setControlsVisible(false), 3500);
    return () => { if (hideTimer.current) window.clearTimeout(hideTimer.current); };
  }, [hasVideo, minimized]);

  const toggleMic = useCallback(async () => {
    setMediaError(null);
    try {
      const deviceId = localStorage.getItem(LS_MIC);
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled, !isMicrophoneEnabled && deviceId && deviceId !== 'default' ? { deviceId } : undefined);
    } catch { setMediaError('No se pudo acceder al micrófono. Revisa permisos y dispositivo.'); }
  }, [localParticipant, isMicrophoneEnabled]);

  const toggleCamera = useCallback(async () => {
    setMediaError(null);
    try {
      const deviceId = localStorage.getItem(LS_CAM);
      await localParticipant.setCameraEnabled(!isCameraEnabled, !isCameraEnabled && deviceId && deviceId !== 'default' ? { deviceId } : undefined);
    } catch { setMediaError('No se pudo iniciar la cámara. Revisa permisos y dispositivo.'); }
  }, [localParticipant, isCameraEnabled]);

  const formattedTime = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;

  if (minimized) {
    return <CompactCall otherName={otherName} otherAvatarUrl={otherAvatarUrl} time={formattedTime} onExpand={onMinimize} onHangup={onHangup} />;
  }

  if (!hasVideo) {
    return (
      <div className="flex h-full flex-col">
        <CallHeader otherName={otherName} otherAvatarUrl={otherAvatarUrl} status={isCalling ? 'Llamando…' : formattedTime} onMinimize={onMinimize} />
        <div className="flex min-h-0 flex-1 items-center justify-center"><Avatar name={otherName} url={otherAvatarUrl} size={72} /></div>
        <CallControls micEnabled={isMicrophoneEnabled} cameraEnabled={isCameraEnabled} showCamera={false} onMic={toggleMic} onCamera={toggleCamera} onHangup={onHangup} />
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-black" onPointerDown={revealControls}>
      {remoteVideo ? (
        <VideoTile trackRef={remoteVideo as VideoTileTrackRef} />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#171a22] to-black text-white">
          <Avatar name={otherName} url={otherAvatarUrl} size={96} />
          <p className="text-sm text-white/70">{isCalling ? `Llamando a ${otherName}…` : 'Esperando video…'}</p>
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/50 border-t-transparent" />
        </div>
      )}

      {localVideo && <DraggableSelfView trackRef={localVideo as VideoTileTrackRef} />}

      <div className={`absolute left-0 right-0 top-0 z-30 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent px-[max(1rem,env(safe-area-inset-left))] pb-8 pt-[max(1rem,env(safe-area-inset-top))] text-white transition-opacity ${controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0 md:pointer-events-auto md:opacity-100'}`}>
        <div><p className="font-semibold">{otherName}</p><p className="text-xs text-white/70">{isCalling ? 'Llamando…' : formattedTime}</p></div>
        <button type="button" onClick={onMinimize} aria-label="Minimizar llamada" className="rounded-full bg-black/40 px-3 py-2 text-sm backdrop-blur">—</button>
      </div>

      {mediaError && <div role="alert" className="absolute left-3 right-3 top-20 z-40 rounded-lg bg-[var(--c-danger)]/90 px-4 py-2 text-center text-xs text-white">{mediaError}</div>}

      <div className={`absolute bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-black/90 to-transparent pb-[max(1rem,env(safe-area-inset-bottom))] pt-12 transition-all ${controlsVisible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0 md:pointer-events-auto md:translate-y-0 md:opacity-100'}`}>
        <CallControls micEnabled={isMicrophoneEnabled} cameraEnabled={isCameraEnabled} showCamera onMic={toggleMic} onCamera={toggleCamera} onHangup={onHangup} overlay />
      </div>
    </div>
  );
}

function DraggableSelfView({ trackRef }: { trackRef: VideoTileTrackRef }) {
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const drag = useRef<{ pointerId: number; x: number; y: number; originX: number; originY: number } | null>(null);
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, originX: position.x, originY: position.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    const maxX = Math.max(0, window.innerWidth - 130);
    const maxY = Math.max(0, window.innerHeight - 190);
    setPosition({ x: Math.min(maxX, Math.max(-maxX, drag.current.originX + event.clientX - drag.current.x)), y: Math.min(maxY, Math.max(-maxY, drag.current.originY + event.clientY - drag.current.y)) });
  };
  const stopDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    drag.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
  };
  return (
    <div onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={stopDrag} onPointerCancel={stopDrag} style={{ transform: `translate3d(${position.x}px, ${position.y}px, 0)`, touchAction: 'none' }} className="absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(5rem,calc(env(safe-area-inset-top)+4rem))] z-20 h-40 w-28 cursor-grab overflow-hidden rounded-2xl border border-white/30 shadow-2xl active:cursor-grabbing sm:h-48 sm:w-36 md:right-6 md:top-auto md:bottom-28 md:h-44 md:w-64">
      <VideoTile compact trackRef={trackRef} />
    </div>
  );
}

function CompactCall({ otherName, otherAvatarUrl, time, onExpand, onHangup }: { otherName: string; otherAvatarUrl?: string | null; time: string; onExpand: () => void; onHangup: () => void }) {
  return <div className="flex h-full items-center justify-between gap-2 px-3"><button type="button" onClick={onExpand} className="flex min-w-0 items-center gap-2 text-left"><Avatar name={otherName} url={otherAvatarUrl} size={28} /><span className="truncate text-xs font-medium">{otherName}</span><span className="text-[10px] text-[var(--c-text-subtle)]">{time}</span></button><button type="button" onClick={onHangup} aria-label="Colgar" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--c-danger)] text-white"><PhoneIcon size={13} className="rotate-[135deg]" /></button></div>;
}

function CallHeader({ otherName, otherAvatarUrl, status, onMinimize }: { otherName: string; otherAvatarUrl?: string | null; status: string; onMinimize: () => void }) {
  return <div className="flex items-center justify-between border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-3 py-2"><div className="flex min-w-0 items-center gap-2"><Avatar name={otherName} url={otherAvatarUrl} size={24} /><div><p className="truncate text-xs font-semibold">{otherName}</p><p className="text-[10px] text-[var(--c-text-subtle)]">{status}</p></div></div><button type="button" onClick={onMinimize} aria-label="Minimizar llamada" className="px-2">—</button></div>;
}

function CallControls({ micEnabled, cameraEnabled, showCamera, onMic, onCamera, onHangup, overlay }: { micEnabled: boolean; cameraEnabled: boolean; showCamera: boolean; onMic: () => void; onCamera: () => void; onHangup: () => void; overlay?: boolean }) {
  return <div className={`flex items-center justify-center gap-4 ${overlay ? '' : 'border-t border-[var(--c-border)] bg-[var(--c-bg-soft)] py-3'}`}><CallCtrl onClick={onMic} active={micEnabled} title={micEnabled ? 'Silenciar' : 'Activar micrófono'}><MicIcon size={18} /></CallCtrl>{showCamera && <CallCtrl onClick={onCamera} active={cameraEnabled} title={cameraEnabled ? 'Apagar cámara' : 'Activar cámara'}><VideoIcon size={18} /></CallCtrl>}<button type="button" onClick={onHangup} title="Colgar" aria-label="Colgar" className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--c-danger)] text-white"><PhoneIcon size={19} className="rotate-[135deg]" /></button></div>;
}

function CallCtrl({ onClick, active, title, children }: { onClick: () => void; active: boolean; title: string; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} title={title} aria-label={title} className={`flex h-11 w-11 items-center justify-center rounded-full text-white backdrop-blur ${active ? 'bg-white/20' : 'bg-[var(--c-danger)]/80'}`}>{children}</button>;
}
