import { Link } from 'react-router-dom';
import { Avatar } from '../../shared/components/Avatar';
import { XIcon } from '../../shared/components/Icon';
import type { EspacioMiembro } from './service';

interface ServerMembersPanelProps {
  members: EspacioMiembro[];
  loading: boolean;
  mobileOpen: boolean;
  onClose: () => void;
}

const ROLE_LABEL: Record<EspacioMiembro['rol'], string> = {
  propietario: 'Propietario',
  admin: 'Administración',
  moderador: 'Moderación',
  miembro: 'Miembros',
};

const ROLE_ORDER: EspacioMiembro['rol'][] = ['propietario', 'admin', 'moderador', 'miembro'];

export function ServerMembersPanel({ members, loading, mobileOpen, onClose }: ServerMembersPanelProps) {
  const content = (
    <div className="flex h-full flex-col bg-[var(--c-bg-soft)]">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--c-border)] px-4">
        <div>
          <h2 className="text-sm font-semibold">Integrantes</h2>
          <p className="text-[10px] text-[var(--c-text-subtle)]">{members.length} miembro{members.length === 1 ? '' : 's'}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Cerrar integrantes" className="rounded-md p-2 text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] lg:hidden"><XIcon size={17} /></button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {loading ? (
          <div className="space-y-3" aria-label="Cargando integrantes">
            {[0, 1, 2].map((item) => <div key={item} className="h-10 animate-pulse rounded-lg bg-[var(--c-bg-raised)]" />)}
          </div>
        ) : members.length === 0 ? (
          <p className="px-2 py-8 text-center text-xs text-[var(--c-text-subtle)]">No se encontraron integrantes.</p>
        ) : ROLE_ORDER.map((role) => {
          const grouped = members.filter((member) => member.rol === role);
          if (grouped.length === 0) return null;
          return (
            <section key={role} className="mb-5">
              <h3 className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">{ROLE_LABEL[role]} · {grouped.length}</h3>
              <div className="space-y-1">
                {grouped.map((member) => (
                  <Link key={member.usuarioId} to={`/app/perfil/${member.usuarioId}`} onClick={onClose} className="flex items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-[var(--c-bg-raised)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--c-primary)]">
                    <Avatar name={member.nombre} url={member.avatarUrl} size={34} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-[var(--c-text)]">{member.nombre}</p>
                      {member.handle && <p className="truncate text-[10px] text-[var(--c-text-subtle)]">@{member.handle}</p>}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-60 shrink-0 border-l border-[var(--c-border)] lg:block">{content}</aside>
      {mobileOpen && (
        <>
          <button type="button" aria-label="Cerrar integrantes" onClick={onClose} className="fixed inset-0 z-40 bg-black/55 lg:hidden" />
          <aside className="fixed inset-y-0 right-0 z-50 w-[min(20rem,88vw)] border-l border-[var(--c-border)] shadow-2xl lg:hidden">{content}</aside>
        </>
      )}
    </>
  );
}
