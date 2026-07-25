import { NavLink } from 'react-router-dom';
import type { ComponentType } from 'react';
import {
  HomeIcon, ChatIcon, SplitIcon, MicIcon, SettingsIcon,
} from '../../../shared/components/Icon';
import { Logo } from '../../../shared/components/Logo';

interface RailItem {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
}

const ALL_ITEMS: RailItem[] = [
  { to: '/app/inicio',   label: 'Inicio',          icon: HomeIcon  },
  { to: '/app/chats',    label: 'Chats de curso',  icon: ChatIcon  },
  { to: '/app/subsalas', label: 'Subsalas',        icon: SplitIcon },
  { to: '/app/voz',      label: 'Canales de voz',  icon: MicIcon   },
];

interface Props {
  onOpenSettings: () => void;
}

/**
 * Icon rail estilo Discord. Iconos verticales con tooltip al hover
 * y barrita lateral indicadora del activo.
 * Las subsalas son visibles para docentes y alumnos. La base de datos decide
 * cuáles puede consultar cada usuario según su curso y asignación.
 */
export function IconRail({ onOpenSettings }: Props) {
  return (
    <aside className="flex h-full w-[78px] flex-col items-center gap-1 border-r border-[var(--c-border)] bg-[var(--c-bg)] py-3">
      <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--c-bg-raised)]">
        <Logo size={28} />
      </div>
      <div className="my-2 h-px w-8 bg-[var(--c-border)]" />

      <nav className="flex flex-1 flex-col items-center gap-1.5">
        {ALL_ITEMS.map((it) => {
          const Icon = it.icon;
          return (
            <NavLink key={it.to} to={it.to} className="uc-rail-link" data-label={it.label}>
              {({ isActive }) => (
                <span className={['uc-rail-pill', isActive ? 'uc-rail-pill--active' : ''].join(' ')}>
                  <Icon size={20} />
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="my-2 h-px w-8 bg-[var(--c-border)]" />

      <button
        onClick={onOpenSettings}
        className="uc-rail-link"
        data-label="Ajustes"
        aria-label="Ajustes"
      >
        <span className="uc-rail-pill"><SettingsIcon size={20} /></span>
      </button>
    </aside>
  );
}
