import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useSession } from '../../../app/providers/SessionProvider';
import { Avatar } from '../../../shared/components/Avatar';
import { Logo } from '../../../shared/components/Logo';
import {
  HomeIcon, UsersIcon, MegaphoneIcon, ShieldIcon, MicIcon,
  BarChartIcon, LayersIcon, AlertTriangleIcon, LogOutIcon, ClipboardIcon,
  BellIcon, HelpCircleIcon, SunIcon, MoonIcon, SearchIcon, MenuIcon, XIcon,
} from '../../../shared/components/Icon';

// Nav del Admin Universitario (NO visible al Super Admin)
const UNI_NAV = [
  { to: 'dashboard',   label: 'Dashboard',          icon: HomeIcon },
  { to: 'academico',   label: 'Catálogo Académico',  icon: LayersIcon },
  { to: 'anuncios',    label: 'Anuncios',            icon: MegaphoneIcon },
  { to: 'solicitudes', label: 'Solicitudes',         icon: AlertTriangleIcon },
  { to: 'voz',         label: 'Canales de Voz',      icon: MicIcon },
  { to: 'tickets',     label: 'Soporte / Tickets',   icon: ClipboardIcon },
  { to: 'solicitudes-soporte', label: 'Solicitudes de Soporte', icon: AlertTriangleIcon },
] as const;

// Nav exclusivo del Super Admin
const SUPER_NAV = [
  { to: 'dashboard',   label: 'Dashboard',         icon: HomeIcon },
  { to: 'solicitudes', label: 'Solicitudes',        icon: AlertTriangleIcon },
  { to: 'tickets',     label: 'Soporte / Tickets',  icon: ClipboardIcon },
  { to: 'usuarios',    label: 'Usuarios',           icon: UsersIcon },
  { to: 'auditoria',   label: 'Auditoría',          icon: ShieldIcon },
  { to: 'reportes',    label: 'Reportes',           icon: BarChartIcon },
] as const;

// ── Super Admin top application bar ──────────────────────────────────────────
function SuperAdminTopBar({
  initial,
  saTheme,
  onToggleTheme,
}: {
  initial: string;
  saTheme: 'light' | 'dark';
  onToggleTheme: () => void;
}) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-6"
      style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
      {/* Left: brand + search */}
      <div className="flex items-center gap-5">
        <span className="text-[13px] font-bold tracking-tight">
          <span style={{ color: 'var(--c-primary)' }}>Unichat</span>
          <span className="text-[var(--c-text-subtle)]"> / Super Admin</span>
        </span>
        <div
          className="relative hidden w-72 cursor-pointer md:block"
          title="Buscar (Ctrl+K)"
          onClick={() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))}
        >
          <SearchIcon size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--c-text-subtle)]" strokeWidth={2.5} />
          <input
            readOnly
            tabIndex={-1}
            className="pointer-events-none w-full cursor-pointer rounded-full border border-[var(--c-border)] bg-[var(--c-bg-raised)] py-1.5 pl-9 pr-4 text-[12px] text-[var(--c-text-subtle)] transition-all"
            placeholder="Buscar usuarios, tickets, logs…"
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 rounded border border-[var(--c-border)] bg-[var(--c-bg-soft)] px-1 py-0.5 text-[9px] text-[var(--c-text-subtle)]">
            Ctrl K
          </kbd>
        </div>
      </div>

      {/* Right: actions + avatar */}
      <div className="flex items-center gap-1">
        {/* bell — notificaciones (próximamente) */}
        <button
          title="Notificaciones · Próximamente"
          className="relative flex h-8 w-8 items-center justify-center rounded-full text-[var(--c-text-muted)] transition-colors hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]"
        >
          <BellIcon size={15} />
        </button>
        {/* help — navega a soporte */}
        <button
          title="Soporte técnico"
          onClick={() => window.open('mailto:soporte@unichat.edu.pe', '_blank')}
          className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--c-text-muted)] transition-colors hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]"
        >
          <HelpCircleIcon size={15} />
        </button>
        {/* light / dark toggle */}
        <button
          onClick={onToggleTheme}
          title={saTheme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--c-text-muted)] transition-colors hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-primary)]"
        >
          {saTheme === 'dark' ? <SunIcon size={15} /> : <MoonIcon size={15} />}
        </button>
        {/* avatar */}
        <div
          className="ml-1 flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold text-white"
          style={{ background: 'var(--c-primary)' }}
        >
          {initial}
        </div>
      </div>
    </header>
  );
}

export function AdminShell() {
  const { user, nivelAdmin, signOut } = useSession();
  const navigate = useNavigate();
  const isSuper = nivelAdmin === 'general';

  const [saTheme, setSaTheme] = useState<'light' | 'dark'>(
    () => (localStorage.getItem('sa-theme') as 'light' | 'dark') ?? 'light'
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    document.body.dataset.context = isSuper ? 'superadmin' : 'academico';
    return () => { document.body.dataset.context = 'academico'; };
  }, [isSuper]);

  useEffect(() => {
    if (!isSuper) return;
    document.body.dataset.saTheme = saTheme;
    localStorage.setItem('sa-theme', saTheme);
    return () => { delete document.body.dataset.saTheme; };
  }, [isSuper, saTheme]);

  const handleToggleTheme = () =>
    setSaTheme((t) => (t === 'light' ? 'dark' : 'light'));

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth', { replace: true });
  };

  const displayName = (user?.user_metadata?.nombre as string | undefined)
    ?? user?.email
    ?? 'Administrador';

  const initial = displayName.charAt(0).toUpperCase();

  // Uni Admin nav class
  const uniNavCls = ({ isActive }: { isActive: boolean }) =>
    [
      'flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-[13px] font-medium transition-colors',
      isActive
        ? 'text-white'
        : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]',
    ].join(' ');

  // Super Admin nav class — gold left border on active
  const superNavCls = ({ isActive }: { isActive: boolean }) =>
    [
      'flex items-center gap-3 py-2.5 pl-3 pr-4 text-[13px] font-medium transition-all duration-150 rounded-r-[var(--radius-sm)]',
      isActive
        ? 'border-l-[3px] border-[#d4a017] pl-[9px] font-semibold'
        : 'border-l-[3px] border-transparent text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-white/5',
    ].join(' ');

  return (
    <div className="flex h-full" style={{ background: 'var(--c-bg)' }}>

      {/* ── Super Admin Sidebar ───────────────────────────────────── */}
      {isSuper ? (
        <aside
          className={[
            'fixed inset-y-0 left-0 z-40 flex w-64 flex-col transition-transform duration-300',
            'lg:relative lg:translate-x-0',
            sidebarOpen ? 'translate-x-0' : '-translate-x-full',
          ].join(' ')}
          style={{ background: '#1a2535' }}
        >
          {/* Logo row */}
          <div
            className="flex h-14 items-center gap-3 px-5 border-b"
            style={{ borderColor: 'rgba(148,163,184,0.12)' }}
          >
            <Logo size={20} />
            <div className="leading-none">
              <p className="text-[12px] font-extrabold tracking-tight text-white">UniChat</p>
              <p className="text-[9px] font-semibold uppercase tracking-widest" style={{ color: '#d4a017' }}>
                Super Admin
              </p>
            </div>
          </div>

          {/* Role badge */}
          <div className="px-4 pt-3 pb-1">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider"
              style={{ background: 'rgba(212,160,23,0.14)', color: '#d4a017' }}
            >
              ◆ Super Admin
            </span>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto py-3 space-y-0.5" onClick={() => setSidebarOpen(false)}>
            {SUPER_NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                style={({ isActive }) => isActive
                  ? { color: '#d4a017', background: 'rgba(212,160,23,0.1)' }
                  : {}}
                className={superNavCls}
              >
                <Icon size={15} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          {/* User footer */}
          <div
            className="border-t p-3 space-y-2"
            style={{ borderColor: 'rgba(148,163,184,0.12)' }}
          >
            <div className="flex items-center gap-2.5">
              <Avatar name={displayName} size={30} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-semibold text-[#e2e8f0]">{displayName}</p>
                <p className="truncate text-[10px] text-[#64748b]">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-[12px] text-[#64748b] transition-colors hover:bg-white/5 hover:text-[#f87171]"
            >
              <LogOutIcon size={13} />
              Cerrar sesión
            </button>
          </div>
        </aside>

      ) : (
        /* ── Uni Admin Sidebar ──────────────────────────────────── */
        <aside
          className={[
            'fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-[var(--c-border)] transition-transform duration-300',
            'lg:relative lg:translate-x-0',
            sidebarOpen ? 'translate-x-0' : '-translate-x-full',
          ].join(' ')}
          style={{ background: 'var(--c-bg-soft)' }}
        >
          {/* Logo */}
          <div className="flex h-14 items-center gap-2.5 border-b border-[var(--c-border)] px-4">
            <Logo size={22} />
            <div className="leading-none">
              <p className="text-[11px] font-extrabold tracking-tight">UniChat</p>
              <p className="text-[9px] font-semibold uppercase tracking-widest" style={{ color: 'var(--c-primary)' }}>
                Admin Panel
              </p>
            </div>
          </div>

          {/* Role badge */}
          <div className="px-4 pt-3 pb-1">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider"
              style={{ background: 'var(--c-primary-soft)', color: 'var(--c-primary)' }}
            >
              ◈ Admin Universitario
            </span>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5" onClick={() => setSidebarOpen(false)}>
            {UNI_NAV.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                style={({ isActive }) => isActive ? { background: 'var(--c-primary)' } : {}}
                className={uniNavCls}
              >
                <Icon size={15} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          {/* User footer */}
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
      )}

      {/* Overlay backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      )}

      {/* ── Main content area ────────────────────────────────────── */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Botón hamburguesa */}
        <button
          onClick={() => setSidebarOpen((v) => !v)}
          aria-label={sidebarOpen ? 'Cerrar menú admin' : 'Abrir menú admin'}
          className="fixed top-3 left-3 z-50 flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--c-bg-raised)] border border-[var(--c-border)] text-[var(--c-text-muted)] lg:hidden transition-colors hover:text-[var(--c-text)]"
        >
          {sidebarOpen ? <XIcon size={18} /> : <MenuIcon size={18} />}
        </button>

        {isSuper && <SuperAdminTopBar initial={initial} saTheme={saTheme} onToggleTheme={handleToggleTheme} />}
        <div className="flex-1 overflow-y-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
