import { useCallback, useEffect, useMemo, useState } from 'react';
import { AcademicLayout } from '../components/AcademicLayout';
import { SectionHeading, SidePanelSearch } from '../components/sidepanels/SidePanelSearch';
import { Button } from '../../../shared/components/Button';
import { PlusIcon, SplitIcon, UsersIcon, XIcon } from '../../../shared/components/Icon';
import { VozRoom } from '../../voz/VozRoom';
import { getLiveKitToken } from '../../voz/service';
import { useSession } from '../../../app/providers/SessionProvider';
import { useMyProfile } from '../../profile/hooks';
import { useCourses } from '../hooks';
import {
  listSubsalas, createSubsalas, listCourseStudentsForSubsalas, assignStudentsToSubsala,
  type Subsala, type CourseStudentAssignment,
} from '../subsalaService';

// ── Tipos locales ─────────────────────────────────────────────────────────────

interface RoomState { token: string; url: string; }

// ── Página principal ──────────────────────────────────────────────────────────

export function SubsalasPage() {
  const { user } = useSession();
  const { profile } = useMyProfile();
  const { data: assignedCourses, loading: loadingCourses } = useCourses();
  const [subsalas, setSubsalas]     = useState<Subsala[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listErr, setListErr]       = useState<string | null>(null);
  const [q, setQ]                   = useState('');
  const [filter, setFilter]         = useState<string>('todos');
  const [active, setActive]         = useState<Subsala | null>(null);
  const [room, setRoom]             = useState<RoomState | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [connectErr, setConnectErr] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newNombre, setNewNombre]   = useState('');
  const [newCourse, setNewCourse]   = useState('');
  const [newCount, setNewCount]     = useState(1);
  const [creating, setCreating]     = useState(false);
  const [assignmentRoom, setAssignmentRoom] = useState<Subsala | null>(null);
  const [courseStudents, setCourseStudents] = useState<CourseStudentAssignment[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [savingAssignments, setSavingAssignments] = useState(false);
  const [assignmentErr, setAssignmentErr] = useState<string | null>(null);

  // Carga inicial desde BD
  useEffect(() => {
    let alive = true;
    setLoadingList(true);
    listSubsalas()
      .then((rows) => { if (alive) setSubsalas(rows); })
      .catch((e) => { if (alive) setListErr(e.message ?? 'Error al cargar subsalas'); })
      .finally(() => { if (alive) setLoadingList(false); });
    return () => { alive = false; };
  }, []);

  const courses = useMemo(
    () => ['todos', ...new Set(subsalas.map((s) => s.course_name).filter(Boolean))],
    [subsalas],
  );

  const filtered = subsalas.filter((b) => {
    if (filter !== 'todos' && b.course_name !== filter) return false;
    const sq = q.toLowerCase();
    return !sq || (b.nombre + b.course_name + (b.topic ?? '')).toLowerCase().includes(sq);
  });

  const selectedCourse = assignedCourses.find((course) => course.id === newCourse);
  const existingForCourse = selectedCourse
    ? subsalas.filter((room) => room.course_name === selectedCourse.nombre).length
    : 0;
  const remainingForCourse = Math.max(0, 6 - existingForCourse);

  const connect = useCallback(async (subsala: Subsala) => {
    if (!user) return;
    setConnecting(true);
    setConnectErr(null);
    try {
      const nombre = (user.user_metadata?.nombre as string | undefined) ?? user.email ?? 'Usuario';
      const data   = await getLiveKitToken(`unichat-subsala-${subsala.id}`, nombre, user.id);
      setActive(subsala);
      setRoom(data);
    } catch (e) {
      setConnectErr(e instanceof Error ? e.message : 'No se pudo conectar');
    } finally {
      setConnecting(false);
    }
  }, [user]);

  const disconnect = useCallback(() => {
    setRoom(null);
    setActive(null);
  }, []);

  const handleCreate = async () => {
    if (!newNombre.trim() || !newCourse || newCount < 1 || newCount > remainingForCourse) return;
    setCreating(true);
    try {
      const created = await createSubsalas({
        nombreBase: newNombre.trim(),
        cursoId: newCourse,
        cantidad: newCount,
      });
      setSubsalas((prev) => [...created, ...prev]);
      setNewNombre(''); setNewCourse(''); setNewCount(1);
      setShowCreate(false);
    } catch (e) {
      setConnectErr(e instanceof Error ? e.message : 'Error al crear subsala');
    } finally {
      setCreating(false);
    }
  };

  const canManage = profile?.rol === 'Docente' || profile?.rol === 'Administrador';

  const openAssignments = async (subsala: Subsala) => {
    if (!subsala.curso_id) {
      setConnectErr('Esta subsala no está vinculada a un curso.');
      return;
    }
    setAssignmentRoom(subsala);
    setCourseStudents([]);
    setSelectedStudentIds(new Set());
    setAssignmentErr(null);
    setLoadingStudents(true);
    try {
      const students = await listCourseStudentsForSubsalas(subsala.curso_id);
      setCourseStudents(students);
      setSelectedStudentIds(new Set(
        students.filter((student) => student.subsala_id === subsala.id).map((student) => student.usuario_id),
      ));
    } catch (error) {
      setAssignmentErr(error instanceof Error ? error.message : 'No se pudieron cargar los alumnos.');
    } finally {
      setLoadingStudents(false);
    }
  };

  const toggleStudent = (userId: string) => {
    setAssignmentErr(null);
    if (
      !selectedStudentIds.has(userId)
      && (!assignmentRoom || selectedStudentIds.size >= assignmentRoom.capacity)
    ) {
      setAssignmentErr(`Esta subsala admite un máximo de ${assignmentRoom?.capacity ?? 6} alumnos.`);
      return;
    }
    setSelectedStudentIds((current) => {
      const next = new Set(current);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
  };

  const saveAssignments = async () => {
    if (!assignmentRoom) return;
    setSavingAssignments(true);
    setAssignmentErr(null);
    try {
      await assignStudentsToSubsala(assignmentRoom.id, [...selectedStudentIds]);
      setAssignmentRoom(null);
    } catch (error) {
      setAssignmentErr(error instanceof Error ? error.message : 'No se pudieron guardar las asignaciones.');
    } finally {
      setSavingAssignments(false);
    }
  };

  // ── Vista con sala activa ────────────────────────────────────────────────────

  if (active) {
    return (
      <AcademicLayout
        side={
          <div className="p-3">
            <div className="rounded-[var(--radius-md)] border border-[var(--c-primary)] bg-[var(--c-primary-soft)] p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--c-primary)]">Sala activa</div>
              <div className="mt-1.5 text-sm font-semibold">{active.nombre}</div>
              <div className="text-xs text-[var(--c-text-muted)]">{active.course_name}</div>
              {active.topic && <div className="mt-2 text-xs text-[var(--c-text-subtle)]">{active.topic}</div>}
              <button
                onClick={disconnect}
                className="mt-3 text-xs text-[var(--c-danger)] hover:underline"
              >
                Salir de la sala
              </button>
            </div>
            <div className="mt-3 space-y-0.5">
              {subsalas.filter((s) => s.active && s.id !== active.id).map((s) => (
                <button
                  key={s.id}
                  onClick={() => connect(s)}
                  className="mx-1 flex w-[calc(100%-0.5rem)] items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]"
                >
                  <SplitIcon size={12} />
                  <span className="truncate">{s.nombre}</span>
                  <span className="ml-auto text-[10px] text-[var(--c-text-subtle)]">{s.course_name}</span>
                </button>
              ))}
            </div>
          </div>
        }
      >
        <div className="flex h-full flex-col">
          <header className="flex items-center justify-between border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-3">
            <div className="flex items-center gap-3">
              <SplitIcon size={18} className="text-[var(--c-primary)]" />
              <div>
                <h1 className="text-base font-semibold tracking-tight">{active.nombre}</h1>
                <p className="text-xs text-[var(--c-text-subtle)]">
                  {active.course_name}{active.topic ? ` · ${active.topic}` : ''}
                </p>
              </div>
            </div>
            <Button size="sm" variant="danger" onClick={disconnect}>Salir de la sala</Button>
          </header>

          {connectErr && (
            <div className="mx-6 mt-3 rounded-lg border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-2 text-xs text-[var(--c-danger)]">
              {connectErr}
            </div>
          )}

          <div className="flex-1 overflow-hidden">
            {room ? (
              <VozRoom
                token={room.token}
                serverUrl={room.url}
                channelName={active.nombre}
                onLeave={disconnect}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4">
                <div className="text-4xl">🔀</div>
                <p className="text-sm text-[var(--c-text-muted)]">Conectando a {active.nombre}…</p>
                <Button size="sm" onClick={() => connect(active)} disabled={connecting}>
                  {connecting ? 'Conectando…' : 'Reintentar'}
                </Button>
              </div>
            )}
          </div>
        </div>
      </AcademicLayout>
    );
  }

  // ── Vista de lista ───────────────────────────────────────────────────────────

  return (
    <AcademicLayout
      side={
        <div>
          <SidePanelSearch value={q} onChange={setQ} placeholder="Buscar subsala…" />
          <SectionHeading>Filtrar por curso</SectionHeading>
          <div className="mx-2 grid gap-1">
            {courses.map((c) => (
              <FilterRow
                key={c}
                label={c === 'todos' ? 'Todos los cursos' : c}
                active={filter === c}
                onClick={() => setFilter(c)}
              />
            ))}
          </div>
        </div>
      }
    >
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6 py-3">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Subsalas</h1>
            <p className="text-xs text-[var(--c-text-subtle)]">Salas de trabajo en grupo con voz y video real.</p>
          </div>
          {canManage && (
            <Button size="sm" leading={<PlusIcon size={14} />} onClick={() => setShowCreate(true)}>
              Nueva subsala
            </Button>
          )}
        </header>

        {connectErr && (
          <div className="mx-6 mt-3 rounded-lg border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-4 py-2 text-xs text-[var(--c-danger)]">
            {connectErr}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-8 py-6">
          {loadingList ? (
            <div className="flex items-center justify-center py-16 gap-2 text-sm text-[var(--c-text-muted)]">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
              Cargando subsalas…
            </div>
          ) : listErr ? (
            <div className="rounded-lg border border-[var(--c-danger)]/30 bg-[var(--c-danger-soft)] px-4 py-3 text-sm text-[var(--c-danger)]">
              {listErr}
            </div>
          ) : filtered.length ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((b) => (
                <BreakoutCard
                  key={b.id}
                  b={b}
                  connecting={connecting}
                  onEnter={() => connect(b)}
                  canManage={canManage}
                  onManage={() => openAssignments(b)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--c-border)] p-12 text-center">
              <SplitIcon size={48} className="mx-auto mb-3 text-[var(--c-text-subtle)]" />
              <p className="text-sm font-medium text-[var(--c-text-muted)]">
                {q || filter !== 'todos'
                  ? 'No hay subsalas con ese filtro.'
                  : canManage ? 'Aún no hay subsalas creadas.' : 'Aún no te asignaron una subsala.'}
              </p>
              {!q && filter === 'todos' && canManage && (
                <p className="mt-1 text-xs text-[var(--c-text-subtle)]">
                  Crea la primera con el botón "Nueva subsala". Las subsalas se guardan en la base de datos y persisten para todos.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal crear subsala */}
      {showCreate && canManage && (
        <div className="uc-modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="uc-modal-panel w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
              <h3 className="text-base font-semibold">Nueva subsala</h3>
              <button onClick={() => setShowCreate(false)} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]">
                <XIcon size={16} />
              </button>
            </div>
            <div className="space-y-4 p-5">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">Nombre base</span>
                <input
                  autoFocus value={newNombre} onChange={(e) => setNewNombre(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                  placeholder="Ej: Equipo"
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">Curso</span>
                <select
                  value={newCourse} onChange={(e) => { setNewCourse(e.target.value); setNewCount(1); }}
                  disabled={loadingCourses || !assignedCourses.length}
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
                >
                  <option value="">{loadingCourses ? 'Cargando cursos...' : 'Selecciona un curso'}</option>
                  {assignedCourses.map((course) => <option key={course.id} value={course.id}>{course.nombre}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">Cantidad de subsalas</span>
                <input
                  type="number" min={1} max={Math.max(1, remainingForCourse)}
                  value={newCount} onChange={(e) => setNewCount(Math.min(6, Math.max(1, Number(e.target.value) || 1)))}
                  disabled={!newCourse || remainingForCourse === 0}
                  className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 text-sm focus:border-[var(--c-primary)] focus:outline-none"
                />
                {newCourse && <span className="mt-1 block text-[11px] text-[var(--c-text-subtle)]">Puedes crear {remainingForCourse} más en este curso (máximo 6).</span>}
              </label>
              <div className="flex justify-end gap-2 border-t border-[var(--c-border)] pt-4">
                <button onClick={() => setShowCreate(false)} className="rounded-[var(--radius-sm)] px-3 py-1.5 text-sm text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]">
                  Cancelar
                </button>
                <button
                  onClick={handleCreate}
                  disabled={!newNombre.trim() || !newCourse || newCount > remainingForCourse || remainingForCourse === 0 || creating}
                  className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--c-primary)] px-4 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
                >
                  {creating && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                  {creating ? 'Creando…' : `Crear ${newCount} subsala${newCount === 1 ? '' : 's'}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {assignmentRoom && canManage && (
        <div className="uc-modal-backdrop" onClick={() => setAssignmentRoom(null)}>
          <div className="uc-modal-panel w-full max-w-md" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
              <div>
                <h3 className="text-base font-semibold">Asignar alumnos</h3>
                <p className="mt-0.5 text-xs text-[var(--c-text-subtle)]">
                  {assignmentRoom.nombre} · {selectedStudentIds.size}/{assignmentRoom.capacity}
                </p>
              </div>
              <button onClick={() => setAssignmentRoom(null)} className="rounded p-1 text-[var(--c-text-subtle)] hover:text-[var(--c-text)]">
                <XIcon size={16} />
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-5">
              {loadingStudents ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-[var(--c-text-muted)]">
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
                  Cargando alumnos…
                </div>
              ) : courseStudents.length === 0 ? (
                <p className="py-8 text-center text-sm text-[var(--c-text-muted)]">No hay alumnos registrados en este curso.</p>
              ) : (
                <div className="space-y-2">
                  {courseStudents.map((student) => {
                    const selected = selectedStudentIds.has(student.usuario_id);
                    const assignedElsewhere = student.subsala_id && student.subsala_id !== assignmentRoom.id;
                    return (
                      <label
                        key={student.usuario_id}
                        className="flex cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-3 py-2.5 hover:border-[var(--c-primary)]/50"
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleStudent(student.usuario_id)}
                          disabled={!selected && selectedStudentIds.size >= assignmentRoom.capacity}
                          className="h-4 w-4 accent-[var(--c-primary)]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{student.nombre}</p>
                          {assignedElsewhere && (
                            <p className="truncate text-[11px] text-[var(--c-warning)]">
                              Está en {student.subsala_nombre}; al marcarlo se moverá aquí.
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {assignmentErr && (
                <div className="mt-3 rounded-md border border-[var(--c-danger)]/40 bg-[var(--c-danger-soft)] px-3 py-2 text-xs text-[var(--c-danger)]">
                  {assignmentErr}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--c-border)] px-5 py-4">
              <Button variant="ghost" size="sm" onClick={() => setAssignmentRoom(null)}>Cancelar</Button>
              <Button size="sm" loading={savingAssignments} onClick={saveAssignments} disabled={loadingStudents}>
                Guardar asignación
              </Button>
            </div>
          </div>
        </div>
      )}
    </AcademicLayout>
  );
}

// ── Tarjeta de subsala ────────────────────────────────────────────────────────

function BreakoutCard({
  b, connecting, onEnter, canManage, onManage,
}: {
  b: Subsala;
  connecting: boolean;
  onEnter: () => void;
  canManage: boolean;
  onManage: () => void;
}) {
  return (
    <article className="flex flex-col rounded-[var(--radius-lg)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SplitIcon size={16} className="text-[var(--c-primary)]" />
          <h3 className="text-base font-semibold">{b.nombre}</h3>
        </div>
        <span className={[
          'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
          b.active
            ? 'bg-[var(--c-success)]/15 text-[var(--c-success)]'
            : 'bg-[var(--c-border)] text-[var(--c-text-subtle)]',
        ].join(' ')}>
          {b.active ? 'Activa' : 'Cerrada'}
        </span>
      </div>

      <div className="mt-1 text-xs text-[var(--c-text-subtle)]">{b.course_name}</div>
      {b.topic && <p className="mt-3 text-sm text-[var(--c-text-muted)]">{b.topic}</p>}

      <div className="mt-4 flex items-center gap-1 text-[10px] text-[var(--c-text-subtle)]">
        <UsersIcon size={11} />
        <span>Capacidad: {b.capacity} personas</span>
      </div>

      <div className="mt-4 flex gap-2">
        {canManage && (
          <Button size="sm" variant="ghost" className="flex-1" onClick={onManage}>
            Asignar alumnos
          </Button>
        )}
        <Button
          size="sm"
          disabled={!b.active || connecting}
          className="flex-1"
          onClick={onEnter}
        >
          {connecting ? 'Conectando…' : 'Entrar'}
        </Button>
      </div>
    </article>
  );
}

// ── Helper ────────────────────────────────────────────────────────────────────

function FilterRow({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={[
        'rounded-md px-2 py-1.5 text-left text-xs transition-colors',
        active
          ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
          : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
      ].join(' ')}
    >
      {label}
    </button>
  );
}
