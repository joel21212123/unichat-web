import { NavLink } from 'react-router-dom';
import { Avatar } from '../../../shared/components/Avatar';
import { relativeTime } from '../../../shared/utils/time';
import type { ConversationListItem } from '../model';

interface Props {
  items: ConversationListItem[];
  loading: boolean;
  emptyHint: string;
}

export function ConversationList({ items, loading, emptyHint }: Props) {
  if (loading) {
    return (
      <ul className="flex flex-col gap-2 px-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <li key={i} className="h-14 animate-pulse rounded-[var(--radius-md)] bg-[var(--c-bg-raised)]/60" />
        ))}
      </ul>
    );
  }

  if (!items.length) {
    return (
      <div className="px-4 py-8 text-center text-xs text-[var(--c-text-subtle)]">
        {emptyHint}
      </div>
    );
  }

  return (
    <ul className="flex flex-col">
      {items.map((c) => (
        <li key={c.id}>
          <NavLink
            to={`/app/chats/${c.id}`}
            className={({ isActive }) =>
              [
                'flex items-center gap-3 px-3 py-2.5 mx-2 rounded-[var(--radius-md)]',
                'transition-colors duration-150',
                isActive
                  ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
                  : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
              ].join(' ')
            }
          >
            <Avatar name={c.titulo} size={38} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium">{c.titulo}</span>
                {c.lastMessageAt && (
                  <span className="flex-none text-[10px] text-[var(--c-text-subtle)]">
                    {relativeTime(c.lastMessageAt)}
                  </span>
                )}
              </div>
              <span className="block truncate text-xs text-[var(--c-text-subtle)]">
                {c.lastMessageText ?? 'Sin mensajes aún'}
              </span>
            </div>
          </NavLink>
        </li>
      ))}
    </ul>
  );
}
