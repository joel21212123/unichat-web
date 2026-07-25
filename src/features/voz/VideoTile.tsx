import { useIsSpeaking, VideoTrack } from '@livekit/components-react';
import type { Participant } from 'livekit-client';
import { MicIcon } from '../../shared/components/Icon';

export interface VideoTileTrackRef {
  participant: Participant;
  [key: string]: unknown;
}

interface VideoTileProps {
  trackRef: VideoTileTrackRef;
  selected?: boolean;
  onSelect?: () => void;
  contain?: boolean;
  compact?: boolean;
}

export function VideoTile({ trackRef, selected, onSelect, contain, compact }: VideoTileProps) {
  const { participant } = trackRef;
  const isSpeaking = useIsSpeaking(participant);
  const name = participant.name ?? participant.identity;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={onSelect ? `Ver a ${name} en grande` : undefined}
      className={[
        'group relative block h-full w-full overflow-hidden bg-black text-left transition-all',
        compact ? 'rounded-xl' : 'rounded-2xl',
        isSpeaking ? 'ring-2 ring-inset ring-[var(--c-success)]' : '',
        selected ? 'ring-2 ring-inset ring-[var(--c-primary)]' : '',
        onSelect ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--c-primary)]' : 'cursor-default',
      ].join(' ')}
    >
      <VideoTrack
        trackRef={trackRef as never}
        className={`h-full w-full ${contain ? 'object-contain' : 'object-cover'}`}
      />
      <span className="pointer-events-none absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
        <span className="truncate">{name}</span>
        {!participant.isMicrophoneEnabled && <MicIcon size={10} />}
      </span>
      {isSpeaking && <span className="sr-only">Hablando</span>}
    </button>
  );
}
