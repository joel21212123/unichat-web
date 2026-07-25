import {
  PhoneIcon, VideoIcon, ScreenIcon, MicIcon,
} from '../../../shared/components/Icon';
import { useSharedStream } from '../../../app/providers/SharedStreamProvider';

interface Props {
  courseName: string;
  members: number;
}

/**
 * Barra de acciones del CourseRoom. Delega cámara/pantalla al
 * SharedStreamProvider — el SharingWidget en el SidePanel queda
 * conectado automáticamente.
 */
export function CallBar({ courseName, members }: Props) {
  const {
    kind, source, startCamera, startScreen, stop,
    voice, joinVoice, leaveVoice,
    muted, setMuted,
  } = useSharedStream();

  const cameraOn = kind === 'camera' && source === courseName;
  const screenOn = kind === 'screen' && source === courseName;
  const onCall   = voice.connected && voice.courseName === courseName;

  const safe = async (fn: () => Promise<void> | void) => { try { await fn(); } catch { /* user cancel */ } };

  return (
    <header className="flex items-center justify-between gap-4 border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-3">
      <div className="min-w-0">
        <h2 className="truncate text-sm font-semibold tracking-wide">{courseName}</h2>
        <p className="text-xs text-[var(--c-text-subtle)]">{members} miembro{members === 1 ? '' : 's'}</p>
      </div>

      <div className="flex items-center gap-1.5">
        <ActionBtn label="Silenciar" active={muted} onClick={() => setMuted(!muted)}>
          <MicIcon size={16} />
        </ActionBtn>

        <ActionBtn
          label="Cámara"
          active={cameraOn}
          onClick={() => safe(() => cameraOn ? stop() : startCamera(courseName))}
        >
          <VideoIcon size={16} />
        </ActionBtn>

        <ActionBtn
          label="Compartir pantalla"
          active={screenOn}
          onClick={() => safe(() => screenOn ? stop() : startScreen(courseName))}
        >
          <ScreenIcon size={16} />
        </ActionBtn>

        <ActionBtn
          label={onCall ? 'Colgar' : 'Llamada'}
          tone={onCall ? 'danger' : 'success'}
          active={onCall}
          onClick={() => onCall ? leaveVoice() : joinVoice(courseName, 'sala-voz')}
        >
          <PhoneIcon size={16} />
        </ActionBtn>
      </div>
    </header>
  );
}

interface ActionBtnProps {
  label: string;
  active?: boolean;
  onClick: () => void;
  tone?: 'neutral' | 'success' | 'danger';
  children: React.ReactNode;
}
function ActionBtn({ label, active, onClick, tone = 'neutral', children }: ActionBtnProps) {
  const base = 'flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] px-3 text-xs font-medium transition-colors';
  const cls =
    active && tone === 'danger'
      ? 'bg-[var(--c-danger)] text-white shadow-[0_8px_22px_-10px_rgba(248,113,113,0.5)]'
      : active
        ? 'bg-[var(--c-primary)] text-white shadow-[0_8px_22px_-10px_var(--c-primary-glow)]'
        : tone === 'success'
          ? 'bg-[color-mix(in_oklch,var(--c-success)_18%,transparent)] text-[var(--c-success)] hover:bg-[var(--c-success)] hover:text-white'
          : 'bg-[var(--c-bg-raised)] text-[var(--c-text-muted)] hover:bg-[var(--c-primary-soft)] hover:text-[var(--c-text)]';
  return (
    <button onClick={onClick} title={label} aria-label={label} className={`${base} ${cls}`}>
      {children}
      <span className="hidden md:inline">{label}</span>
    </button>
  );
}
