import { useCourses } from '../hooks';
import { AcademicLayout } from '../components/AcademicLayout';
import { CourseSidePanel } from '../components/sidepanels/CourseSidePanel';
import { CourseCard } from '../components/CourseCard';
import { ChatIcon } from '../../../shared/components/Icon';

export function CourseChatsPage() {
  const { data, loading } = useCourses();

  return (
    <AcademicLayout side={<CourseSidePanel courses={data} loading={loading} />}>
      <div className="flex h-full flex-col overflow-hidden">
        <header className="border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-8 py-4">
          <h1 className="text-lg font-semibold tracking-tight">Chats de curso</h1>
          <p className="text-xs text-[var(--c-text-subtle)]">
            Selecciona un curso desde la barra lateral o las tarjetas de abajo.
          </p>
        </header>
        <div className="flex-1 overflow-y-auto px-8 py-6">
          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-44 animate-pulse rounded-[var(--radius-lg)] bg-[var(--c-bg-raised)]" />
              ))}
            </div>
          ) : data.length ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {data.map((c) => (<CourseCard key={c.id} course={c} />))}
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center text-sm text-[var(--c-text-muted)]">
              <ChatIcon size={48} className="mb-3 text-[var(--c-text-subtle)]" />
              No tienes cursos asignados todavía.
            </div>
          )}
        </div>
      </div>
    </AcademicLayout>
  );
}
