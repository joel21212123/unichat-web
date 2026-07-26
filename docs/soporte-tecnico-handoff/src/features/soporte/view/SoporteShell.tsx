import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useSession } from '../../../app/providers/SessionProvider';
import { Avatar } from '../../../shared/components/Avatar';
import { Logo } from '../../../shared/components/Logo';
import {
  HomeIcon, ClipboardIcon, AlertTriangleIcon, BookOpenIcon,
  LogOutIcon, MenuIcon, XIcon,
} from '../../../shared/components/Icon';

const SOPORTE_NAV = [
  { to: 'dashboard',   label: 'Dashboard',   icon: HomeIcon },
  { to: 'tickets',     label: 'Tickets',     icon: ClipboardIcon },
  { to: 'solicitudes', label: 'Solicitudes', icon: AlertTriangleIcon },
  { to: 'historial',   label: 'Historial',   icon: BookOpenIcon },
] as const;

export function SoporteShell() {
  const { user, signOut } = useSession();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    document.body.dataset.context = 'soporte';
    return () => { document.body.dataset.context = 'academico'; };
  }, []);

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth', { replace: true });
  };

  const displayName = (user?.user_metadata?.nombre as string | undefined) ?? user?.email ?? 'Soporte';
  const navCls = ({ isActive }: { isActive: boolean }) =>
    [
      'flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-[13px] font-medium transition-colors',
      isActive
        ? 'text-white'
        : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
    ].join(' ');

  return (
    <div className="flex h-full" style={{ background: 'var(--c-bg)' }}>
      <aside
        className={[
          'fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-[var(--c-border)] transition-transform duration-300',
          'lg:relative lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
        style={{ background: 'var(--c-bg-soft)' }}
      >
        <div className="flex h-14 items-center gap-2.5 border-b border-[var(--c-border)] px-4">
          <Logo size={22} />
          <div className="leading-none">
            <p className="text-[11px] font-extrabold tracking-tight">UniChat</p>
            <p className="text-[9px] font-semibold uppercase tracking-widest" style={{ color: 'var(--c-primary)' }}>
              Panel de Soporte
            </p>
          </div>
        </div>

        <div className="px-4 pt-3 pb-1">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider"
            style={{ background: 'var(--c-primary-soft)', color: 'var(--c-primary)' }}
          >
            ◈ Soporte Técnico
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5" onClick={() => setSidebarOpen(false)}>
          {SOPORTE_NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              style={({ isActive }) => isActive ? { background: 'var(--c-primary)' } : {}}
              className={navCls}
            >
              <Icon size={15} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-[var(--c-border)] p-3 space-y-2">
          <div className="flex items-center gap-2">
            <Avatar name={displayName} size={30} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{displayName}</p>
              <p className="truncate text-[10px] text-[var(--c-text-subtle)]">{user?.email}</p>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs text-[var(--c-text-subtle)] transition-colors hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-danger)]"
          >
            <LogOutIcon size={13} />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} aria-hidden />
      )}

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <button
          onClick={() => setSidebarOpen((v) => !v)}
          aria-label={sidebarOpen ? 'Cerrar menú' : 'Abrir menú'}
          className="fixed top-3 left-3 z-50 flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--c-bg-raised)] border border-[var(--c-border)] text-[var(--c-text-muted)] lg:hidden transition-colors hover:text-[var(--c-text)]"
        >
          {sidebarOpen ? <XIcon size={18} /> : <MenuIcon size={18} />}
        </button>
        <div className="flex-1 overflow-y-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
