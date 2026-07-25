import { Outlet } from 'react-router-dom';
import { useInstitutionalGate } from '../hooks';
import { EmailGate } from '../components/EmailGate';
import { IconRail } from '../components/IconRail';
import { ContextSwitch } from '../../shell/components/ContextSwitch';
import { useState } from 'react';
import { SettingsModal } from '../../settings/SettingsModal';
import { useSession } from '../../../app/providers/SessionProvider';

/**
 * Shell del modo Académico. Si el correo institucional aún no está
 * verificado, muestra el gate. Caso contrario, delega al Outlet —
 * cada página académica usa <AcademicLayout/> para presentar su
 * SidePanel + contenido principal.
 *
 * Los admins se marcan como verificados automáticamente en useInstitutionalGate().
 */
export function AcademicShell() {
  const { verified } = useInstitutionalGate();
  const { loading, loadingProfile } = useSession();
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (loading || loadingProfile) {
    return (
      <div className="flex h-screen items-center justify-center bg-[var(--c-bg)] text-[var(--c-text)]">
        <div className="flex flex-col items-center gap-3" role="status" aria-live="polite">
          <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
          <span className="text-xs text-[var(--c-text-muted)]">Cargando tu entorno...</span>
        </div>
      </div>
    );
  }

  // Los admins no ven el gate de verificación (están automáticamente verificados)
  const showGate = !verified;

  return showGate ? (
    <div className="flex h-screen flex-col bg-[var(--c-bg)] text-[var(--c-text)]">
      {/* Barra superior con switch de entorno — visible siempre, incluso en el gate */}
      <div className="flex items-center justify-between border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-4 py-2">
        <span className="text-xs font-medium text-[var(--c-text-muted)]">Entorno</span>
        <div className="w-48">
          <ContextSwitch />
        </div>
      </div>
      <div className="flex flex-1 overflow-hidden">
        <IconRail onOpenSettings={() => setSettingsOpen(true)} />
        <main className="flex-1 overflow-hidden">
          <EmailGate />
        </main>
      </div>
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  ) : (
    <div className="h-screen text-[var(--c-text)]">
      <Outlet />
    </div>
  );
}
