import { useNavigate } from 'react-router-dom';
import type { CourseSummary } from '../model';
import { LockIcon } from '../../../shared/components/Icon';

interface Props {
  course: CourseSummary;
  variant?: 'card' | 'row';
}

/**
 * Card de curso estilo Discord — gradiente sutil por curso, badge de no-leídos
 * y atajos rápidos a chat / voz / video.
 */
export function CourseCard({ course, variant = 'card' }: Props) {
  const navigate = useNavigate();
  const chatId = course.conversacionId ?? course.id;
  const openChat = () => {
    if (course.chatHabilitado && course.conversacionId) navigate(`/app/chats/${chatId}`);
  };

  if (variant === 'row') {
    return (
      <button
        onClick={openChat}
        disabled={!course.chatHabilitado}
        className="uc-card flex w-full items-center gap-3 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-3 py-2.5 text-left"
      >
        <Icon course={course} size={42} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-medium">{course.nombre}</span>
            {!course.chatHabilitado && <LockIcon size={14} />}
            {course.unread ? <UnreadBadge count={course.unread} /> : null}
          </div>
          <div className="truncate text-xs text-[var(--c-text-subtle)]">
            {course.codigo} · {course.miembros} estudiantes
          </div>
        </div>
      </button>
    );
  }

  return (
    <article
      onClick={openChat}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && openChat()}
      className={`uc-card relative flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] ${course.chatHabilitado ? 'cursor-pointer' : 'cursor-not-allowed opacity-80'}`}
    >
      {/* Banner con gradiente personalizado */}
      <div
        className="relative h-20 w-full"
        style={{
          background: `linear-gradient(135deg, ${course.colorHex}, color-mix(in oklch, ${course.colorHex} 30%, transparent))`,
        }}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,rgba(255,255,255,0.18),transparent_55%)]" />
        {course.unread ? (
          <div className="absolute right-3 top-3"><UnreadBadge count={course.unread} /></div>
        ) : null}
        {!course.chatHabilitado && <div className="absolute right-3 top-3 rounded-full bg-black/60 p-2 text-white"><LockIcon size={16} /></div>}
      </div>

      {/* Icon + info */}
      <div className="-mt-7 flex items-end gap-3 px-4">
        <Icon course={course} size={56} className="ring-4 ring-[var(--c-bg-soft)]" />
        <div className="flex-1 pb-1">
          <h3 className="truncate text-base font-semibold">{course.nombre}</h3>
          <p className="truncate text-xs text-[var(--c-text-subtle)]">
            {course.carrera} · Ciclo {course.ciclo}
          </p>
        </div>
      </div>

      <div className="px-4 pt-3">
        <p className="line-clamp-2 min-h-[2.5em] text-xs text-[var(--c-text-muted)]">
          {course.lastMessageText ?? 'Sin mensajes recientes.'}
        </p>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[var(--c-border)] px-4 py-2.5">
        <span className="text-[11px] text-[var(--c-text-subtle)]">
          {course.miembros} miembro{course.miembros === 1 ? '' : 's'}
        </span>
      </div>
    </article>
  );
}

function Icon({ course, size, className = '' }: { course: CourseSummary; size: number; className?: string }) {
  return (
    <span
      className={`flex flex-none items-center justify-center rounded-2xl font-bold text-white ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.34,
        background: `linear-gradient(135deg, ${course.colorHex}, color-mix(in oklch, ${course.colorHex} 50%, var(--c-secondary)))`,
        boxShadow: `0 8px 24px -10px ${course.colorHex}`,
      }}
    >
      {course.iconText}
    </span>
  );
}

function UnreadBadge({ count }: { count: number }) {
  return (
    <span className="inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-[var(--c-danger)] px-1.5 text-[10px] font-semibold text-white shadow-md">
      {count > 99 ? '99+' : count}
    </span>
  );
}
