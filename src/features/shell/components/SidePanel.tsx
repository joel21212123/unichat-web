import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { ContextSwitch } from './ContextSwitch';
import { useAppContext } from '../../../app/providers/ContextProvider';
import { useInstitutionalGate } from '../../academic/hooks';
import { useMembers } from '../../../app/providers/MembersPanelProvider';
import { SharingWidget } from './SharingWidget';
import { UserPill } from './UserPill';
import {
  UsersIcon, HomeIcon, ChatIcon, MicIcon,
  SplitIcon, GlobeIcon, FolderIcon,
} from '../../../shared/components/Icon';
import { NotificationBell } from '../../notifications/components/NotificationBell';

const ALL_ACADEMIC_NAV = [
  { to: '/app/inicio',     label: 'Inicio',          icon: HomeIcon   },
  { to: '/app/chats',      label: 'Chats de curso',  icon: ChatIcon   },
  { to: '/app/voz',        label: 'Canales de voz',  icon: MicIcon    },
  { to: '/app/subsalas',   label: 'Subsalas',        icon: SplitIcon  },
  { to: '/app/explorar',   label: 'Explorar',        icon: GlobeIcon  },
  { to: '/app/contactos',  label: 'Contactos',       icon: UsersIcon  },
  { to: '/app/documentos', label: 'Documentos',      icon: FolderIcon },
];

interface Props {
  /** Contenido del medio (lista de canales/cursos/contactos según ruta). */
  children: ReactNode;
  /** Texto principal del header (ej. "UniChat"). */
  brand?: string;
  /** Texto secundario (ej. "Plataforma Académica" o el correo). */
  subtitle?: string;
  onOpenSettings: () => void;
}

/**
 * Panel intermedio estilo Discord. Estructura:
 *   [Header — brand + ContextSwitch]
 *   [Body   — children]
 *   [SharingWidget — flotante cuando hay stream o voz activa]
 *   [UserPill — siempre]
 */
export function SidePanel({ children, brand = 'UniChat', subtitle, onOpenSettings }: Props) {
  const { context } = useAppContext();
  const { email } = useInstitutionalGate();
  const { showMembers, toggleMembers } = useMembers();

  const sub = subtitle ?? (context === 'academico'
    ? (email ?? 'Plataforma Académica')
    : 'Espacio Personal');

  return (
    <aside className="flex h-full w-64 flex-none flex-col border-r border-[var(--c-border)] bg-[var(--c-bg-soft)]">
      <header className="flex flex-col gap-3 border-b border-[var(--c-border)] px-3 py-3">
        <div className="flex items-start justify-between px-1">
          <div className="leading-tight">
            <div className="text-base font-bold">{brand}</div>
            <div className="truncate text-[10px] text-[var(--c-text-subtle)]">{sub}</div>
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <button
              onClick={toggleMembers}
              aria-label={showMembers ? 'Ocultar miembros' : 'Mostrar miembros'}
              title={showMembers ? 'Ocultar miembros' : 'Mostrar miembros'}
              className={[
                'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
                showMembers
                  ? 'bg-[var(--c-primary-soft)] text-[var(--c-primary)]'
                  : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
              ].join(' ')}
            >
              <UsersIcon size={14} />
            </button>
          </div>
        </div>
        <ContextSwitch />
      </header>

      {context === 'academico' && (
        <nav className="flex flex-col gap-0.5 border-b border-[var(--c-border)] px-2 py-2">
          {ALL_ACADEMIC_NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => [
                'flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors',
                isActive
                  ? 'bg-[var(--c-primary-soft)] text-[var(--c-text)]'
                  : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
              ].join(' ')}
            >
              <Icon size={16} />
              <span>{label}</span>
            </NavLink>
          ))}

        </nav>
      )}

      <div className="flex-1 overflow-y-auto py-2">{children}</div>

      <SharingWidget />
      <UserPill onOpenSettings={onOpenSettings} />
    </aside>
  );
}
