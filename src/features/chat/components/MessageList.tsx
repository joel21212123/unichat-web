import { useEffect, useMemo, useRef } from 'react';
import { MessageBubble } from './MessageBubble';
import { dayLabel } from '../../../shared/utils/time';
import type { ChatMessage, UserMini } from '../model';
import type { VotoInfo } from '../service';

interface Props {
  messages: ChatMessage[];
  users: Record<string, UserMini>;
  myId: string | null;
  loading: boolean;
  reactions?: Record<string, Record<string, string[]>>;
  readBy?: Record<string, string[]>;
  onReact?: (mensajeId: string, emoji: string) => void;
  onReply?: (message: ChatMessage) => void;
  onEdit?: (mensajeId: string) => void;
  onDelete?: (mensajeId: string) => void;
  votes?: Record<string, VotoInfo[]>;
  onVote?: (mensajeId: string, opcionIdx: number) => void;
}

export function MessageList({ messages, users, myId, loading, reactions = {}, readBy = {}, onReact, onReply, onEdit, onDelete, votes = {}, onVote }: Props) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (loading) return;
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, loading]);

  /** Agrupar por día + por bloques del mismo remitente para esconder avatares repetidos */
  const groups = useMemo(() => groupMessages(messages), [messages]);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-[var(--c-text-subtle)]">
        Cargando mensajes…
      </div>
    );
  }

  if (!messages.length) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 px-8 text-center">
        <div className="text-4xl">💬</div>
        <p className="text-sm font-medium">Aún no hay mensajes</p>
        <p className="text-xs text-[var(--c-text-subtle)]">Sé el primero en escribir.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-6 py-4">
      <div className="mx-auto flex max-w-3xl flex-col gap-1">
        {groups.map((g, gi) => (
          <div key={gi} className="flex flex-col gap-1">
            <DayDivider date={g.day} />
            {g.items.map(({ msg, isFirstOfBlock, isLastOfBlock }) => {
              const sender = msg.remitenteId ? users[msg.remitenteId] : undefined;
              const isMine = !!myId && msg.remitenteId === myId;
              return (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  sender={sender}
                  isMine={isMine}
                  showAvatar={isLastOfBlock}
                  showHeader={isFirstOfBlock}
                  reactions={reactions[msg.id]}
                  readBy={readBy[msg.id]}
                  myId={myId}
                  users={users}
                  onReact={onReact ? (emoji) => onReact(msg.id, emoji) : undefined}
                  onReply={onReply}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  pollVotes={votes[msg.id]}
                  onVote={onVote ? (idx) => onVote(msg.id, idx) : undefined}
                />
              );
            })}
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </div>
  );
}

function DayDivider({ date }: { date: string }) {
  return (
    <div className="my-3 flex items-center gap-3 text-[10px] uppercase tracking-wider text-[var(--c-text-subtle)]">
      <span className="h-px flex-1 bg-[var(--c-border)]" />
      <span>{dayLabel(date)}</span>
      <span className="h-px flex-1 bg-[var(--c-border)]" />
    </div>
  );
}

interface GroupedMsg {
  msg: ChatMessage;
  isFirstOfBlock: boolean;
  isLastOfBlock: boolean;
}
interface DayGroup { day: string; items: GroupedMsg[]; }

function groupMessages(messages: ChatMessage[]): DayGroup[] {
  const days: DayGroup[] = [];
  for (const msg of messages) {
    const dayKey = msg.createdAt.slice(0, 10);
    let day = days[days.length - 1];
    if (!day || day.day.slice(0, 10) !== dayKey) {
      day = { day: msg.createdAt, items: [] };
      days.push(day);
    }
    const prev = day.items[day.items.length - 1]?.msg;
    const isFirstOfBlock = !prev || prev.remitenteId !== msg.remitenteId;
    if (isFirstOfBlock && day.items.length) {
      day.items[day.items.length - 1].isLastOfBlock = true;
    }
    day.items.push({ msg, isFirstOfBlock, isLastOfBlock: false });
  }
  for (const d of days) {
    if (d.items.length) d.items[d.items.length - 1].isLastOfBlock = true;
  }
  return days;
}
