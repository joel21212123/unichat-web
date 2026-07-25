import { useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';
import type { CourseSummary } from '../../model';
import { SidePanelSearch, SectionHeading } from './SidePanelSearch';
import { LockIcon } from '../../../../shared/components/Icon';

interface Props {
  courses: CourseSummary[];
  loading?: boolean;
}

/** Side panel para Chats de curso — búsqueda + lista de cursos. */
export function CourseSidePanel({ courses, loading }: Props) {
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return courses;
    return courses.filter((c) =>
      c.nombre.toLowerCase().includes(s) ||
      c.codigo.toLowerCase().includes(s) ||
      c.carrera.toLowerCase().includes(s),
    );
  }, [courses, q]);

  return (
    <div className="flex flex-col">
      <SidePanelSearch value={q} onChange={setQ} placeholder="Buscar curso o código…" />
      <SectionHeading>Cursos · {filtered.length}</SectionHeading>

      {loading && (
        <div className="mx-2 my-1 space-y-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-md bg-[var(--c-bg-raised)]/60" />
          ))}
        </div>
      )}

      {!loading && filtered.map((c) => c.chatHabilitado ? (
        <NavLink
          key={c.id}
          to={`/app/chats/${c.conversacionId ?? c.id}`}
          className={({ isActive }) =>
            [
              'mx-2 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors',
              isActive
                ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
                : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
            ].join(' ')
          }
        >
          <span
            className="flex h-7 w-7 flex-none items-center justify-center rounded-md text-[10px] font-bold text-white"
            style={{ background: `linear-gradient(135deg, ${c.colorHex}, color-mix(in oklch, ${c.colorHex} 50%, var(--c-secondary)))` }}
          >
            {c.iconText}
          </span>
          <span className="min-w-0 flex-1 truncate">{c.nombre}</span>
          {c.unread ? (
            <span className="ml-auto inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[var(--c-danger)] px-1 text-[9px] font-bold text-white">
              {c.unread > 99 ? '99+' : c.unread}
            </span>
          ) : null}
        </NavLink>
      ) : (
        <div key={c.id} className="mx-2 flex cursor-not-allowed items-center gap-2 rounded-md px-2 py-1.5 text-sm text-[var(--c-text-subtle)]" title="El administrador debe habilitar este chat">
          <span className="flex h-7 w-7 flex-none items-center justify-center rounded-md text-[10px] font-bold text-white" style={{ background: c.colorHex }}>{c.iconText}</span>
          <span className="min-w-0 flex-1 truncate">{c.nombre}</span><LockIcon size={13} />
        </div>
      ))}

      {!loading && !filtered.length && (
        <div className="mx-3 mt-2 rounded-md border border-dashed border-[var(--c-border)] p-3 text-center text-[11px] text-[var(--c-text-subtle)]">
          Sin coincidencias.
        </div>
      )}
    </div>
  );
}
