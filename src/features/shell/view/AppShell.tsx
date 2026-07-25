import { useEffect, useRef, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAppContext } from '../../../app/providers/ContextProvider';
import { useSharedStream } from '../../../app/providers/SharedStreamProvider';
import { useMembers } from '../../../app/providers/MembersPanelProvider';
import { useSession } from '../../../app/providers/SessionProvider';
import { useCall } from '../../../app/providers/CallProvider';
import { Sidebar } from '../components/Sidebar';
import { MembersPanel } from '../components/MembersPanel';
import { AcademicShell } from '../../academic/view/AcademicShell';
import { PersonalEmailGate } from '../../academic/components/EmailGate';
import { IncomingCallModal } from '../../personal/components/IncomingCallModal';
import { DmCallOverlay } from '../../personal/components/DmCallOverlay';
import { ContextSwitch } from '../components/ContextSwitch';
import { MenuIcon, XIcon } from '../../../shared/components/Icon';
import { useMyProfile } from '../../profile/hooks';

/**
 * Shell principal de la app.
 *
 * Los overlays globales de llamada se renderizan SIEMPRE (independientemente
 * del contexto personal/académico) para que una llamada entrante sea visible
 * desde cualquier sección de la app.
 */
export function AppShell() {
  const { context } = useAppContext();
  const { stop, leaveVoice } = useSharedStream();
  const { showMembers } = useMembers();
  const { nivelAdmin } = useSession();
  const { profile, loading: loadingProfile, refresh } = useMyProfile();
  const navigate = useNavigate();
  const prevCtxRef = useRef(context);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ── Estado global de llamadas ─────────────────────────────────────────────
  const { phase: callPhase, incoming, active, acceptCall, rejectCall, hangup } = useCall();

  useEffect(() => {
    if (nivelAdmin) navigate('/admin-panel', { replace: true });
  }, [nivelAdmin, navigate]);

  useEffect(() => {
    if (prevCtxRef.current !== context) {
      prevCtxRef.current = context;
      stop();
      leaveVoice();
      navigate('/app');
    }
  }, [context, stop, leaveVoice, navigate]);

  const showPersonalEmailGate = context === 'personal' && !loadingProfile && profile && !profile.personalEmailVerified;

  const content = context === 'academico'
    ? <AcademicShell />
    : showPersonalEmailGate
      ? (
        <div className="flex h-screen flex-col bg-[var(--c-bg)] text-[var(--c-text)]">
          <div className="flex items-center justify-between border-b border-[var(--c-border)] bg-[var(--c-bg-soft)] px-4 py-2">
            <span className="text-xs font-medium text-[var(--c-text-muted)]">Entorno</span>
            <div className="w-48">
              <ContextSwitch />
            </div>
          </div>
          <main className="flex-1 overflow-hidden">
            <PersonalEmailGate onSaved={refresh} />
          </main>
        </div>
      )
    : (
      <div className="flex h-screen bg-[var(--c-bg)] text-[var(--c-text)]">
        {/* Sidebar: oculto en móvil, visible en lg+; overlay cuando se abre en móvil */}
        <div className={[
          'fixed inset-y-0 left-0 z-40 transition-transform duration-300 lg:relative lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}>
          <Sidebar />
        </div>
        {/* Overlay de fondo en móvil cuando el sidebar está abierto */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-hidden
          />
        )}
        <main className="flex-1 overflow-hidden">
          {/* Botón hamburguesa en móvil */}
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label={sidebarOpen ? 'Cerrar menú' : 'Abrir menú'}
            className="fixed top-3 left-3 z-50 flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--c-bg-raised)] border border-[var(--c-border)] text-[var(--c-text-muted)] lg:hidden transition-colors hover:text-[var(--c-text)]"
          >
            {sidebarOpen ? <XIcon size={18} /> : <MenuIcon size={18} />}
          </button>
          <Outlet />
        </main>
        {showMembers && <MembersPanel />}
      </div>
    );

  return (
    <>
      {content}

      {/* ── Overlay global: llamada entrante ─────────────────────────────────
          Flota sobre TODO (personal + académico). z-[9999] garantiza que
          aparece por encima de cualquier modal o panel existente.
          Bloquea interacciones detrás mientras el usuario decide. */}
      {callPhase === 'ringing_in' && incoming && (
        <IncomingCallModal
          callerName={incoming.callerName}
          callerAvatarUrl={incoming.callerAvatarUrl}
          hasVideo={incoming.hasVideo}
          onAccept={() => void acceptCall()}
          onReject={() => void rejectCall()}
        />
      )}

      {/* ── Overlay global: llamada activa / marcando ─────────────────────
          Persiste al navegar entre páginas (estilo WhatsApp / Discord).
          Esquina inferior-derecha, minimizable. */}
      {(callPhase === 'ringing_out' || callPhase === 'active') && active && (
        <DmCallOverlay
          token={active.token}
          serverUrl={active.serverUrl}
          roomName={active.roomName}
          hasVideo={active.hasVideo}
          otherName={active.otherName}
          otherAvatarUrl={active.otherAvatarUrl}
          isCalling={active.isCalling}
          onHangup={() => void hangup()}
        />
      )}
    </>
  );
}
