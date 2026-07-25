import { useParams } from 'react-router-dom';
import { useSession } from '../../../app/providers/SessionProvider';
import { useMessages } from '../../chat/hooks';
import { MessageList } from '../../chat/components/MessageList';
import { MessageComposer } from '../../chat/components/MessageComposer';
import { AcademicLayout } from '../components/AcademicLayout';
import { CourseSidePanel } from '../components/sidepanels/CourseSidePanel';
import { useCourses } from '../hooks';
import { LockIcon } from '../../../shared/components/Icon';

export function CourseRoomPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  const { data: allCourses, loading: loadingCourses } = useCourses();
  const course = allCourses.find((c) => c.conversacionId === id) ?? allCourses.find((c) => c.id === id) ?? null;
  const enabledConversationId = course?.chatHabilitado ? (course.conversacionId ?? null) : null;
  const {
    messages, users, mentionUsers, loading, sending, scanning,
    send, sendMedia, sendPoll, sendSticker,
    editMessage, deleteMessage,
    reactions, readBy, toggleReaction, votes, voteOnPoll,
  } = useMessages(enabledConversationId);

  return (
    <AcademicLayout side={<CourseSidePanel courses={allCourses} loading={loadingCourses} />}>
      <div className="flex h-full flex-col">
        <header className="border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-3">
          <h1 className="text-base font-semibold">{course?.nombre ?? 'Curso'}</h1>
          <p className="text-xs text-[var(--c-text-subtle)]">{course?.miembros ?? 0} miembros</p>
        </header>
        {!loadingCourses && course && !course.chatHabilitado ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <LockIcon size={44} className="text-[var(--c-text-subtle)]" />
            <h2 className="text-lg font-semibold">Chat bloqueado</h2>
            <p className="max-w-md text-sm text-[var(--c-text-muted)]">El administrador debe habilitar el chat de este curso antes de que docentes y alumnos puedan entrar.</p>
          </div>
        ) : <>
        <MessageList
          messages={messages}
          users={users}
          myId={user?.id ?? null}
          loading={loading}
          reactions={reactions}
          readBy={readBy}
          onReact={toggleReaction}
          onEdit={(msgId) => {
            const msg = messages.find((m) => m.id === msgId);
            if (!msg) return;
            const newText = window.prompt('Editar mensaje:', msg.text);
            if (newText && newText.trim() !== msg.text) {
              void editMessage(msgId, newText);
            }
          }}
          onDelete={(msgId) => {
            if (window.confirm('¿Eliminar este mensaje?')) {
              void deleteMessage(msgId);
            }
          }}
          votes={votes}
          onVote={voteOnPoll}
        />
        <MessageComposer
          onSend={send}
          onSendMedia={sendMedia}
          onSendPoll={sendPoll}
          onSendSticker={sendSticker}
          userId={user?.id}
          mentionableUsers={mentionUsers}
          sending={sending}
          scanning={scanning}
          disabled={!enabledConversationId}
        />
        </>}
      </div>
    </AcademicLayout>
  );
}
