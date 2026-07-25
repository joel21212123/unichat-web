import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LiveKitRoom, RoomAudioRenderer, StartAudio, useIsSpeaking,
  useLocalParticipant, useParticipants, useTracks,
} from '@livekit/components-react';
import { Track, type Participant } from 'livekit-client';
import { Avatar } from '../../shared/components/Avatar';
import { MicIcon, PhoneIcon, ScreenIcon, VideoIcon } from '../../shared/components/Icon';
import { joinVozChannel, leaveVozChannel, updateVozMuted } from './service';
import { VideoTile, type VideoTileTrackRef } from './VideoTile';

interface Props {
  token: string;
  serverUrl: string;
  channelName: string;
  canalId?: string;
  userId?: string;
  onLeave: () => void;
  initialAudio?: boolean;
  initialVideo?: boolean;
  onParticipantsChanged?: () => void;
}

const LS_MIC = 'unichat.mic';
const LS_CAM = 'unichat.cam';

export function VozRoom({
  token, serverUrl, channelName, canalId, userId, onLeave,
  initialAudio = false, initialVideo = false, onParticipantsChanged,
}: Props) {
  return (
    <LiveKitRoom
      token={token}
      serverUrl={serverUrl}
      connect
      audio={initialAudio}
      video={initialVideo}
      onDisconnected={onLeave}
      style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}
    >
      <RoomAudioRenderer />
      <StartAudio
        label="Activar audio"
        className="absolute left-1/2 top-2 z-50 -translate-x-1/2 rounded-lg bg-[var(--c-primary)] px-4 py-2 text-xs font-medium text-white shadow"
      />
      <RoomUI
        channelName={channelName}
        canalId={canalId}
        userId={userId}
        onLeave={onLeave}
        onParticipantsChanged={onParticipantsChanged}
      />
    </LiveKitRoom>
  );
}

type TrackRef = ReturnType<typeof useTracks>[number];

function RoomUI({ channelName, canalId, userId, onLeave, onParticipantsChanged }: {
  channelName: string;
  canalId?: string;
  userId?: string;
  onLeave: () => void;
  onParticipantsChanged?: () => void;
}) {
  const participants = useParticipants();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } = useLocalParticipant();
  const [micErr, setMicErr] = useState<string | null>(null);
  const [cameraErr, setCameraErr] = useState<string | null>(null);
  const [screenErr, setScreenErr] = useState<string | null>(null);
  const [selectedSid, setSelectedSid] = useState<string | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const hideTimer = useRef<number | null>(null);

  const cameraRefs = useTracks(
    [{ source: Track.Source.Camera, withPlaceholder: false }],
    { onlySubscribed: false },
  );
  const screenRefs = useTracks(
    [{ source: Track.Source.ScreenShare, withPlaceholder: false }],
    { onlySubscribed: false },
  );

  const videoSids = useMemo(() => new Set(cameraRefs.map((ref) => ref.participant.sid)), [cameraRefs]);
  const audioOnly = useMemo(() => participants.filter((p) => !videoSids.has(p.sid)), [participants, videoSids]);
  const selectedVideo = cameraRefs.find((ref) => ref.participant.sid === selectedSid);
  const featuredScreen = screenRefs[0];
  const hasVisuals = cameraRefs.length > 0 || screenRefs.length > 0;

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setControlsVisible(false), 3500);
  }, []);

  useEffect(() => {
    if (!hasVisuals) return;
    hideTimer.current = window.setTimeout(() => setControlsVisible(false), 3500);
    return () => { if (hideTimer.current) window.clearTimeout(hideTimer.current); };
  }, [hasVisuals]);

  const joinSeqRef = useRef(0);
  useEffect(() => {
    if (!canalId || !userId) return;
    const seq = ++joinSeqRef.current;
    joinVozChannel(canalId, userId)
      .then(() => { if (seq === joinSeqRef.current) onParticipantsChanged?.(); })
      .catch(() => undefined);
    return () => {
      leaveVozChannel(canalId, userId)
        .finally(() => onParticipantsChanged?.())
        .catch(() => undefined);
    };
  }, [canalId, userId, onParticipantsChanged]);

  useEffect(() => {
    if (!canalId || !userId) return;
    updateVozMuted(canalId, userId, !isMicrophoneEnabled)
      .then(() => onParticipantsChanged?.())
      .catch(() => undefined);
  }, [isMicrophoneEnabled, canalId, userId, onParticipantsChanged]);

  const toggleMic = useCallback(async () => {
    setMicErr(null);
    try {
      const deviceId = localStorage.getItem(LS_MIC);
      await localParticipant.setMicrophoneEnabled(
        !isMicrophoneEnabled,
        !isMicrophoneEnabled && deviceId && deviceId !== 'default' ? { deviceId } : undefined,
      );
    } catch {
      setMicErr('No se pudo acceder al micrófono. Revisa los permisos y el dispositivo seleccionado.');
    }
  }, [localParticipant, isMicrophoneEnabled]);

  const toggleCamera = useCallback(async () => {
    setCameraErr(null);
    try {
      const deviceId = localStorage.getItem(LS_CAM);
      await localParticipant.setCameraEnabled(
        !isCameraEnabled,
        !isCameraEnabled && deviceId && deviceId !== 'default' ? { deviceId } : undefined,
      );
    } catch {
      setCameraErr('No se pudo iniciar la cámara. Revisa los permisos y el dispositivo seleccionado.');
    }
  }, [localParticipant, isCameraEnabled]);

  const toggleScreen = useCallback(async () => {
    setScreenErr(null);
    try { await localParticipant.setScreenShareEnabled(!isScreenShareEnabled); }
    catch { setScreenErr('No se pudo compartir la pantalla. Revisa los permisos del navegador.'); }
  }, [localParticipant, isScreenShareEnabled]);

  const errors = [micErr, cameraErr, screenErr].filter(Boolean) as string[];

  return (
    <div
      className={`relative flex min-h-0 flex-1 flex-col overflow-hidden ${hasVisuals ? 'bg-[#090b10]' : 'bg-[var(--c-bg)]'}`}
      onPointerDown={hasVisuals ? revealControls : undefined}
    >
      {errors.length > 0 && (
        <div className="absolute left-3 right-3 top-3 z-40 space-y-1" role="alert">
          {errors.map((error) => (
            <div key={error} className="rounded-lg border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-2 text-xs text-[var(--c-danger)] backdrop-blur">{error}</div>
          ))}
        </div>
      )}

      {featuredScreen ? (
        <SpotlightStage
          featured={featuredScreen}
          cameras={cameraRefs}
          selectedSid={selectedSid}
          onSelect={setSelectedSid}
        />
      ) : cameraRefs.length > 0 ? (
        <CameraStage cameraRefs={cameraRefs} selectedVideo={selectedVideo} selectedSid={selectedSid} onSelect={setSelectedSid} />
      ) : (
        <VoiceStage participants={participants} channelName={channelName} />
      )}

      {hasVisuals && audioOnly.length > 0 && (
        <div className="absolute left-3 top-3 z-20 hidden max-w-[calc(100%-1.5rem)] gap-2 overflow-x-auto md:flex">
          {audioOnly.map((participant) => <AudioChip key={participant.sid} participant={participant} />)}
        </div>
      )}

      <div className={[
        'z-30 flex shrink-0 items-center justify-center gap-3 transition-all duration-300',
        hasVisuals
          ? `absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent pb-[max(1rem,env(safe-area-inset-bottom))] pt-10 ${controlsVisible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0 md:pointer-events-auto md:translate-y-0 md:opacity-100'}`
          : 'border-t border-[var(--c-border)] bg-[var(--c-bg-soft)] py-4',
      ].join(' ')}>
        <CtrlBtn onClick={toggleMic} title={isMicrophoneEnabled ? 'Silenciar' : 'Activar micrófono'} active={isMicrophoneEnabled}><MicIcon size={18} /></CtrlBtn>
        <CtrlBtn onClick={toggleCamera} title={isCameraEnabled ? 'Apagar cámara' : 'Activar cámara'} active={isCameraEnabled}><VideoIcon size={18} /></CtrlBtn>
        <CtrlBtn onClick={toggleScreen} title={isScreenShareEnabled ? 'Dejar de compartir pantalla' : 'Compartir pantalla'} active={isScreenShareEnabled}><ScreenIcon size={18} /></CtrlBtn>
        <button type="button" onClick={onLeave} title="Desconectar" aria-label="Desconectar" className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--c-danger)] text-white transition hover:scale-105"><PhoneIcon size={18} /></button>
      </div>
    </div>
  );
}

function CameraStage({ cameraRefs, selectedVideo, selectedSid, onSelect }: {
  cameraRefs: TrackRef[];
  selectedVideo?: TrackRef;
  selectedSid: string | null;
  onSelect: (sid: string | null) => void;
}) {
  if (selectedVideo) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2 p-2 pb-20 md:flex-row md:p-4 md:pb-24">
        <div className="min-h-0 flex-1"><VideoTile trackRef={selectedVideo as VideoTileTrackRef} selected onSelect={() => onSelect(null)} /></div>
        <div className="flex h-24 shrink-0 gap-2 overflow-x-auto md:h-auto md:w-44 md:flex-col md:overflow-y-auto">
          {cameraRefs.filter((ref) => ref.participant.sid !== selectedSid).map((ref) => (
            <div key={ref.participant.sid} className="h-full min-w-32 md:h-28 md:w-full"><VideoTile compact trackRef={ref as VideoTileTrackRef} onSelect={() => onSelect(ref.participant.sid)} /></div>
          ))}
        </div>
      </div>
    );
  }
  const gridClass = cameraRefs.length === 1 ? 'grid-cols-1 max-w-5xl' : cameraRefs.length <= 4 ? 'grid-cols-2 max-w-6xl' : 'grid-cols-2 md:grid-cols-3 max-w-7xl';
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-2 pb-20 md:p-4 md:pb-24">
      <div className={`mx-auto grid h-full max-h-full w-full gap-2 md:gap-3 ${gridClass}`}>
        {cameraRefs.map((ref) => (
          <div key={ref.participant.sid} className="min-h-0 min-w-0"><VideoTile trackRef={ref as VideoTileTrackRef} onSelect={() => onSelect(ref.participant.sid)} /></div>
        ))}
      </div>
    </div>
  );
}

function SpotlightStage({ featured, cameras, selectedSid, onSelect }: {
  featured: TrackRef;
  cameras: TrackRef[];
  selectedSid: string | null;
  onSelect: (sid: string | null) => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 p-2 pb-20 md:flex-row md:p-4 md:pb-24">
      <div className="min-h-0 flex-1"><VideoTile contain trackRef={featured as VideoTileTrackRef} /></div>
      {cameras.length > 0 && (
        <div className="flex h-24 shrink-0 gap-2 overflow-x-auto md:h-auto md:w-44 md:flex-col md:overflow-y-auto">
          {cameras.map((ref) => <div key={ref.participant.sid} className="h-full min-w-32 md:h-28 md:w-full"><VideoTile compact selected={selectedSid === ref.participant.sid} trackRef={ref as VideoTileTrackRef} onSelect={() => onSelect(ref.participant.sid)} /></div>)}
        </div>
      )}
    </div>
  );
}

function VoiceStage({ participants, channelName }: { participants: Participant[]; channelName: string }) {
  return (
    <div className="flex-1 overflow-y-auto px-4 py-5 md:px-6">
      <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">{participants.length} conectado{participants.length === 1 ? '' : 's'} · {channelName}</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {participants.map((participant) => <VoiceCard key={participant.sid} participant={participant} />)}
      </div>
    </div>
  );
}

function VoiceCard({ participant }: { participant: Participant }) {
  const isSpeaking = useIsSpeaking(participant);
  return (
    <div className={`flex min-h-36 flex-col items-center justify-center rounded-2xl border bg-[var(--c-bg-soft)] p-4 ${isSpeaking ? 'border-[var(--c-success)] ring-2 ring-[var(--c-success)]' : 'border-[var(--c-border)]'}`}>
      <Avatar name={participant.name ?? participant.identity} size={64} />
      <p className="mt-3 max-w-full truncate text-sm font-medium">{participant.name ?? participant.identity}</p>
      {!participant.isMicrophoneEnabled && <span className="mt-1 text-[10px] text-[var(--c-danger)]">Silenciado</span>}
    </div>
  );
}

function AudioChip({ participant }: { participant: Participant }) {
  const isSpeaking = useIsSpeaking(participant);
  return (
    <div className={`flex shrink-0 items-center gap-2 rounded-full bg-black/60 px-2 py-1 text-xs text-white backdrop-blur ${isSpeaking ? 'ring-1 ring-[var(--c-success)]' : ''}`}>
      <Avatar name={participant.name ?? participant.identity} size={24} />
      <span className="max-w-28 truncate">{participant.name ?? participant.identity}</span>
      {!participant.isMicrophoneEnabled && <MicIcon size={10} />}
    </div>
  );
}

function CtrlBtn({ onClick, title, active, children }: { onClick: () => void; title: string; active: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} title={title} aria-label={title} className={`flex h-11 w-11 items-center justify-center rounded-full text-[var(--c-text)] transition hover:scale-105 ${active ? 'bg-[var(--c-primary-soft)] text-[var(--c-primary)]' : 'bg-[var(--c-bg-raised)] text-[var(--c-text-muted)]'}`}>{children}</button>
  );
}
