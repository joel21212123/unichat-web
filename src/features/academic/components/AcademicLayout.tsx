import { useState } from 'react';
import type { ReactNode } from 'react';
import { SidePanel } from '../../shell/components/SidePanel';
import { MembersPanel } from '../../shell/components/MembersPanel';
import { SettingsModal } from '../../settings/SettingsModal';
import { useMembers } from '../../../app/providers/MembersPanelProvider';
import { MenuIcon, XIcon } from '../../../shared/components/Icon';

interface Props {
  /** Contenido del side panel (lista de cursos, canales, contactos…). */
  side: ReactNode;
  /** Contenido principal de la página. */
  children: ReactNode;
}

export function AcademicLayout({ side, children }: Props) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { showMembers } = useMembers();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-full bg-[var(--c-bg)]">
      {/* SidePanel: overlay en móvil, relativo en lg+ */}
      <div className={[
        'fixed inset-y-0 left-0 z-40 transition-transform duration-300 lg:relative lg:translate-x-0',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full',
      ].join(' ')}>
        <SidePanel onOpenSettings={() => setSettingsOpen(true)}>{side}</SidePanel>
      </div>

      {/* Overlay de fondo en móvil */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      )}

      <main className="flex-1 overflow-hidden bg-[var(--c-bg)]">
        {/* Botón hamburguesa en móvil */}
        <button
          onClick={() => setSidebarOpen((v) => !v)}
          aria-label={sidebarOpen ? 'Cerrar menú' : 'Abrir menú de cursos'}
          className="fixed top-3 left-3 z-50 flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--c-bg-raised)] border border-[var(--c-border)] text-[var(--c-text-muted)] lg:hidden transition-colors hover:text-[var(--c-text)]"
        >
          {sidebarOpen ? <XIcon size={18} /> : <MenuIcon size={18} />}
        </button>
        {children}
      </main>
      {showMembers && <MembersPanel />}

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
