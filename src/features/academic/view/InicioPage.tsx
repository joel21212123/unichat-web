import { useAnuncios, useCourses } from '../hooks';
import { AnnouncementCarousel } from '../components/AnnouncementCarousel';
import { CourseCard } from '../components/CourseCard';
import { useMyProfile } from '../../profile/hooks';
import { AcademicLayout } from '../components/AcademicLayout';

export function InicioPage() {
  const { data: anuncios, loading: loadingA } = useAnuncios();
  const { data: courses,  loading: loadingC } = useCourses();
  const { profile, fallbackName } = useMyProfile();

  const greeting = greetingFor(new Date());
  const firstName = (profile?.nombre ?? fallbackName).split(' ')[0];

  return (
    <AcademicLayout side={null}>
      <div className="flex h-full flex-col overflow-y-auto">
        <header className="border-b border-[var(--c-border)] bg-gradient-to-b from-[var(--c-bg-soft)] to-transparent px-8 py-6">
          <h1 className="text-2xl font-semibold tracking-tight">
            {greeting}
            {firstName && <span className="gradient-text">, {firstName}.</span>}
          </h1>
          <p className="mt-1 text-sm text-[var(--c-text-muted)]">
            Aquí está lo último de tu universidad.
          </p>
        </header>

        <div className="flex-1 px-8 py-6">
          <AnnouncementCarousel items={anuncios} loading={loadingA} />

          <section className="mt-10">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight">Tus cursos</h2>
              <span className="text-xs text-[var(--c-text-subtle)]">
                {courses.length} curso{courses.length === 1 ? '' : 's'}
              </span>
            </div>

            {loadingC ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-44 animate-pulse rounded-[var(--radius-lg)] bg-[var(--c-bg-raised)]" />
                ))}
              </div>
            ) : courses.length === 0 ? (
              <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-10 text-center">
                <p className="text-sm font-medium text-[var(--c-text)]">Aún no tienes cursos asignados.</p>
                <p className="mt-1 text-xs text-[var(--c-text-muted)]">
                  Cuando estés matriculado en un grupo académico, tus cursos aparecerán aquí.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {courses.map((c) => (<CourseCard key={c.id} course={c} />))}
              </div>
            )}
          </section>
        </div>
      </div>
    </AcademicLayout>
  );
}

function greetingFor(d: Date): string {
  const h = d.getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}
