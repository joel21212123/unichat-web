import { Avatar } from '../../../shared/components/Avatar';

interface Props {
  name: string;
  avatarUrl?: string | null;
  hasUnviewed?: boolean;
  isOwn?: boolean;
  hasStories?: boolean;
  size?: number;
  onClick: () => void;
  onAdd?: () => void;
}

export function StoryRing({
  name, avatarUrl, hasUnviewed = false, isOwn = false, hasStories = false,
  size = 44, onClick, onAdd,
}: Props) {
  const ringColor = hasUnviewed
    ? 'ring-2 ring-[var(--c-primary)]'
    : 'ring-2 ring-[var(--c-border)]';

  return (
    <div className="relative flex flex-none flex-col items-center gap-1">
      <button onClick={onClick} title={isOwn ? 'Ver mi historia' : name} className="flex flex-col items-center gap-1">
        <div className={[
          'rounded-full transition-all',
          isOwn ? (hasStories ? 'ring-2 ring-[var(--c-primary)]' : 'ring-2 ring-[var(--c-border)] ring-dashed') : ringColor,
        ].join(' ')}>
          <Avatar name={name} url={avatarUrl} size={size} />
        </div>

        <span className="w-14 truncate text-center text-[10px] text-[var(--c-text-subtle)]">
          {isOwn ? 'Tu historia' : name.split(' ')[0]}
        </span>
      </button>

      {isOwn && onAdd && (
        <button
          type="button"
          onClick={onAdd}
          title={hasStories ? 'Agregar otra historia' : 'Crear historia'}
          aria-label={hasStories ? 'Agregar otra historia' : 'Crear historia'}
          className="absolute right-0 top-7 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--c-primary)] text-xs font-bold text-white ring-2 ring-[var(--c-bg)] hover:brightness-110"
        >
          +
        </button>
      )}
    </div>
  );
}
