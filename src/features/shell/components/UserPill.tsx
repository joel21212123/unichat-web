import { useNavigate } from 'react-router-dom';
import { Avatar } from '../../../shared/components/Avatar';
import { useMyProfile } from '../../profile/hooks';
import { useSharedStream } from '../../../app/providers/SharedStreamProvider';
import {
  MicIcon, SettingsIcon, LogOutIcon, HeadsetIcon, SlashIcon,
} from '../../../shared/components/Icon';
import { useSession } from '../../../app/providers/SessionProvider';

interface Props {
  onOpenSettings: () => void;
}

/**
 * Pill del usuario al pie del SidePanel — estilo Discord:
 * avatar + nombre + estado, botones de mute/headset/settings/logout.
 */
export function UserPill({ onOpenSettings }: Props) {
  const { profile, fallbackName } = useMyProfile();
  const { signOut } = useSession();
  const navigate = useNavigate();
  const { muted, setMuted, deafened, setDeafened, voice } = useSharedStream();

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth', { replace: true });
  };

  const status = voice.connected ? `En ${voice.channelName ?? 'canal de voz'}` : 'En línea';
  return (
    <div className="border-t border-[var(--c-border)] bg-[var(--c-bg)] px-2 py-2">
      <div className="flex items-center gap-2 rounded-md px-1 py-1.5 hover:bg-[var(--c-bg-raised)]">
        <div className="relative">
          <Avatar name={profile?.nombre ?? fallbackName} url={profile?.avatarUrl} size={32} />
          <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full bg-[var(--c-success)] ring-2 ring-[var(--c-bg)]" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold">{profile?.nombre ?? fallbackName}</div>
          <div className="truncate text-[10px] text-[var(--c-text-subtle)]">{status}</div>
        </div>

        <div className="flex items-center gap-0.5">
          <PillBtn
            label={muted ? 'Activar micrófono' : 'Silenciar'}
            active={muted}
            onClick={() => setMuted(!muted)}
            danger={muted}
          >
            <MicIcon size={15} />
            {muted && <span aria-hidden className="absolute inset-0 flex items-center justify-center"><SlashIcon size={20} strokeWidth={2.4} /></span>}
          </PillBtn>

          <PillBtn
            label={deafened ? 'Activar audio' : 'Silenciar audio'}
            active={deafened}
            onClick={() => setDeafened(!deafened)}
            danger={deafened}
          >
            <HeadsetIcon size={15} />
            {deafened && <span aria-hidden className="absolute inset-0 flex items-center justify-center"><SlashIcon size={20} strokeWidth={2.4} /></span>}
          </PillBtn>

          <PillBtn label="Ajustes" onClick={onOpenSettings}>
            <SettingsIcon size={15} />
          </PillBtn>

          <PillBtn label="Cerrar sesión" onClick={handleSignOut}>
            <LogOutIcon size={15} />
          </PillBtn>
        </div>
      </div>
    </div>
  );
}

function PillBtn({
  label, onClick, active, danger, children,
}: { label: string; onClick: () => void; active?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={[
        'relative flex h-8 w-8 items-center justify-center rounded-md',
        active && danger
          ? 'text-[var(--c-danger)] bg-[var(--c-danger-soft)]'
          : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
      ].join(' ')}
    >
      {children}
    </button>
  );
}
