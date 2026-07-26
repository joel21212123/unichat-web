import { useSession } from '../../../app/providers/SessionProvider';
import { useMessages } from '../../chat/hooks';
import { MessageList } from '../../chat/components/MessageList';
import { MessageComposer } from '../../chat/components/MessageComposer';

interface Props {
  conversacionId: string | null;
  /** true si el caso ya está resuelto, o si el viewer no puede escribir (otro agente asignado) */
  readOnly: boolean;
  emptyLabel?: string;
}

export function SoporteChatPanel({ conversacionId, readOnly, emptyLabel }: Props) {
  const { user } = useSession();
  const { messages, users, loading, sending, error, send, sendMedia } = useMessages(conversacionId);

  if (!conversacionId) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-[var(--c-text-subtle)]">
        {emptyLabel ?? 'Sin conversación asociada.'}
      </div>
    );
  }

  return (
    <div className="flex h-[420px] flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg)]">
      <div className="flex flex-1 flex-col overflow-y-auto px-3 py-2">
        <MessageList messages={messages} users={users} myId={user?.id ?? null} loading={loading} />
      </div>
      {error && <p className="border-t border-[var(--c-border)] px-3 py-1 text-[11px] text-[var(--c-danger)]">{error}</p>}
      <div className="border-t border-[var(--c-border)]">
        {readOnly ? (
          <p className="px-3 py-3 text-center text-[11px] text-[var(--c-text-subtle)]">
            Este caso está cerrado. Ya no se pueden enviar mensajes.
          </p>
        ) : (
          <MessageComposer
            onSend={send}
            onSendMedia={sendMedia}
            userId={user?.id}
            sending={sending}
          />
        )}
      </div>
    </div>
  );
}
