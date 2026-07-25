import { useMembers } from '../../../app/providers/MembersPanelProvider';
import { Avatar } from '../../../shared/components/Avatar';
import { XIcon } from '../../../shared/components/Icon';
import { useContacts } from '../../contacts/hooks';
import type { ContactUser, EstadoPresencia } from '../../contacts/service';

const STATUS_COLOR: Record<EstadoPresencia, string> = {
  online:  '#34d399',
  away:    '#fbbf24',
  busy:    '#ef4444',
  offline: '#6e6886',
};

const STATUS_LABEL: Record<EstadoPresencia, string> = {
  online:  'En línea',
  away:    'Ausente',
  busy:    'Ocupado',
  offline: 'Desconectado',
};

export function MembersPanel() {
  const { toggleMembers } = useMembers();
  const { contacts, loading } = useContacts();

  // Solo contactos aceptados
  const accepted = contacts.filter((c) => c.relacion === 'aceptado');
  const online  = accepted.filter((c) => c.presencia !== 'offline');
  const offline = accepted.filter((c) => c.presencia === 'offline');

  return (
    <aside className="flex h-full w-56 flex-none flex-col border-l border-[var(--c-border)] bg-[var(--c-bg)]">
      <header className="flex items-center justify-between border-b border-[var(--c-border)] px-4 py-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
          Contactos · {accepted.length}
        </span>
        <button
          onClick={toggleMembers}
          aria-label="Ocultar panel"
          className="flex h-6 w-6 items-center justify-center rounded text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]"
        >
          <XIcon size={13} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto py-2">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
          </div>
        ) : accepted.length === 0 ? (
          <p className="px-4 py-4 text-center text-xs text-[var(--c-text-subtle)]">
            Aún no tienes contactos.<br />Búscalos en la sección Contactos.
          </p>
        ) : (
          <>
            {online.length > 0 && (
              <>
                <p className="px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                  Activos — {online.length}
                </p>
                {online.map((m) => <MemberRow key={m.id} m={m} />)}
              </>
            )}
            {offline.length > 0 && (
              <>
                <p className="mt-3 px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
                  Sin conexión — {offline.length}
                </p>
                {offline.map((m) => <MemberRow key={m.id} m={m} />)}
              </>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

function MemberRow({ m }: { m: ContactUser }) {
  return (
    <div className="mx-2 flex w-[calc(100%-1rem)] items-center gap-2 rounded-md px-2 py-1.5">
      <div className="relative flex-none">
        <Avatar name={m.nombre} url={m.avatarUrl} size={28} />
        <span
          className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--c-bg)]"
          style={{ background: STATUS_COLOR[m.presencia] }}
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-medium">{m.nombre}</div>
        <div className="truncate text-[10px] text-[var(--c-text-subtle)]">
          {STATUS_LABEL[m.presencia]}
        </div>
      </div>
    </div>
  );
}
