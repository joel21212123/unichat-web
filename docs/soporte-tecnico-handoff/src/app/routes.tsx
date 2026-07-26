import { Navigate, Route, Routes } from 'react-router-dom';
import { WelcomePage } from '../features/welcome/view/WelcomePage';
import { AuthPage } from '../features/auth/view/AuthPage';
import { AppShell } from '../features/shell/view/AppShell';
import { ChatPage } from '../features/chat/view/ChatPage';
import { InicioPage } from '../features/academic/view/InicioPage';
import { CourseChatsPage } from '../features/academic/view/CourseChatsPage';
import { CourseRoomPage } from '../features/academic/view/CourseRoomPage';
import { VozPage } from '../features/academic/view/VozPage';
import { ExplorarPage } from '../features/academic/view/ExplorarPage';
import { SubsalasPage } from '../features/academic/view/SubsalasPage';
import { ContactosPage } from '../features/academic/view/ContactosPage';
import { DocumentosPage } from '../features/academic/view/DocumentosPage';
import { ServidoresListPage } from '../features/servidor/ServidoresListPage';
import { ServidorPage } from '../features/servidor/ServidorPage';
import { AdminPage } from '../features/academic/view/AdminPage';
// Admin panel
import { AdminShell } from '../features/admin/view/AdminShell';
import { AdminDashboardPage } from '../features/admin/view/AdminDashboardPage';
import { AdminUsersPage } from '../features/admin/view/AdminUsersPage';
import { AdminAcademicPage } from '../features/admin/view/AdminAcademicPage';
import { AdminAnunciosPage } from '../features/admin/view/AdminAnunciosPage';
import { AdminSolicitudesPage } from '../features/admin/view/AdminSolicitudesPage';
import { AdminVozPage } from '../features/admin/view/AdminVozPage';
import { AdminAuditoriaPage } from '../features/admin/view/AdminAuditoriaPage';
import { AdminReportesPage } from '../features/admin/view/AdminReportesPage';
import { AdminTicketsPage } from '../features/admin/view/AdminTicketsPage';
import { AdminSolicitudesDerivadasPage } from '../features/admin/view/AdminSolicitudesDerivadasPage';
// Panel de Soporte Técnico
import { SoporteShell } from '../features/soporte/view/SoporteShell';
import { SoporteDashboardPage } from '../features/soporte/view/SoporteDashboardPage';
import { SoporteTicketsPage } from '../features/soporte/view/SoporteTicketsPage';
import { SoporteSolicitudesPage } from '../features/soporte/view/SoporteSolicitudesPage';
import { SoporteHistorialPage } from '../features/soporte/view/SoporteHistorialPage';
import { RecoverPage } from '../features/auth/view/RecoverPage';
import { AuthCallbackPage } from '../features/auth/view/AuthCallbackPage';
import { NotFoundPage } from '../features/shell/view/NotFoundPage';
import { PrivacyPage } from '../features/shell/view/PrivacyPage';
import { TermsPage } from '../features/shell/view/TermsPage';
import { JoinChannelPage } from '../features/personal/view/JoinChannelPage';
import { JoinServerPage } from '../features/servidor/JoinServerPage';
import { SearchPage } from '../features/personal/view/SearchPage';
import { ProfilePage } from '../features/personal/view/ProfilePage';
import { useSession } from './providers/SessionProvider';
import { useAppContext } from './providers/ContextProvider';
import type { ReactNode } from 'react';

function FullscreenSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--c-bg)]">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" aria-label="Cargando" />
    </div>
  );
}

/** Redirects to /admin-panel if admin, else to /app.
 *  Espera a loadingProfile para tener nivelAdmin definitivo antes de redirigir.
 *  Sin esta espera, los admins llegan a /app porque nivelAdmin aún es null. */
function RedirectIfAuth({ children }: { children: ReactNode }) {
  const { session, loading, loadingProfile, nivelAdmin, rol } = useSession();
  if (loading || loadingProfile) return <FullscreenSpinner />;
  if (session) {
    if (nivelAdmin) return <Navigate to="/admin-panel" replace />;
    if (rol === 'Soporte') return <Navigate to="/soporte-panel" replace />;
    return <Navigate to="/app" replace />;
  }
  return <>{children}</>;
}

/** Requires authenticated session; redirects to /auth otherwise */
function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();
  if (loading) return <FullscreenSpinner />;
  if (!session) return <Navigate to="/auth" replace />;
  return <>{children}</>;
}

/** Requires authenticated admin session (cualquier nivel_admin). */
function RequireAdmin({ children }: { children: ReactNode }) {
  const { session, loading, loadingProfile, nivelAdmin } = useSession();
  if (loading || loadingProfile) return <FullscreenSpinner />;
  if (!session) return <Navigate to="/auth" replace />;
  if (!nivelAdmin) return <Navigate to="/app" replace />;
  return <>{children}</>;
}

/** Requires nivel_admin === 'general' (Super Admin).
 *  Un Admin Universitario que intente acceder es redirigido al dashboard. */
function RequireSuperAdmin({ children }: { children: ReactNode }) {
  const { session, loading, loadingProfile, nivelAdmin } = useSession();
  if (loading || loadingProfile) return <FullscreenSpinner />;
  if (!session) return <Navigate to="/auth" replace />;
  if (nivelAdmin !== 'general') return <Navigate to="/admin-panel/dashboard" replace />;
  return <>{children}</>;
}

/** Requires rol === 'Soporte'. Los demás roles se redirigen a su interfaz correspondiente. */
function RequireSoporte({ children }: { children: ReactNode }) {
  const { session, loading, loadingProfile, rol } = useSession();
  if (loading || loadingProfile) return <FullscreenSpinner />;
  if (!session) return <Navigate to="/auth" replace />;
  if (rol !== 'Soporte') return <Navigate to="/app" replace />;
  return <>{children}</>;
}

function ContextualIndex() {
  const { context } = useAppContext();
  return context === 'academico' ? <Navigate to="inicio" replace /> : <Navigate to="chats" replace />;
}

function ContextualChats() {
  const { context } = useAppContext();
  return context === 'academico' ? <CourseChatsPage /> : <ChatPage />;
}

function ContextualChat() {
  const { context } = useAppContext();
  return context === 'academico' ? <CourseRoomPage /> : <ChatPage />;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* ── Public ─────────────────────────────────────── */}
      <Route path="/"            element={<RedirectIfAuth><WelcomePage /></RedirectIfAuth>} />
      <Route path="/auth"        element={<RedirectIfAuth><AuthPage /></RedirectIfAuth>} />
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route path="/auth/recover" element={<RecoverPage />} />
      <Route path="/privacidad"  element={<PrivacyPage />} />
      <Route path="/terminos"    element={<TermsPage />} />

      {/* ── Regular app ────────────────────────────────── */}
      <Route path="/app" element={<RequireAuth><AppShell /></RequireAuth>}>
        <Route index            element={<ContextualIndex />} />
        <Route path="inicio"    element={<InicioPage />} />
        <Route path="chats"     element={<ContextualChats />} />
        <Route path="chats/:id" element={<ContextualChat />} />
        <Route path="voz"        element={<VozPage />} />
        <Route path="explorar"   element={<ExplorarPage />} />
        <Route path="subsalas"   element={<SubsalasPage />} />
        <Route path="contactos"  element={<ContactosPage />} />
        <Route path="documentos" element={<DocumentosPage />} />
        <Route path="servidores" element={<ServidoresListPage />} />
        <Route path="servidor/:espacioId" element={<ServidorPage />} />
        <Route path="servidor/:espacioId/:canalId" element={<ServidorPage />} />
        <Route path="admin"      element={<AdminPage />} />
        <Route path="join/:code"          element={<JoinChannelPage />} />
        <Route path="join-server/:code" element={<JoinServerPage />} />
        <Route path="buscar"        element={<SearchPage />} />
        <Route path="perfil/:userId" element={<ProfilePage />} />
      </Route>

      {/* ── Admin panel ────────────────────────────────── */}
      <Route path="/admin-panel" element={<RequireAdmin><AdminShell /></RequireAdmin>}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard"   element={<AdminDashboardPage />} />
        {/* Rutas exclusivas de Super Admin (nivel_admin === 'general') */}
        <Route path="usuarios"    element={<RequireSuperAdmin><AdminUsersPage /></RequireSuperAdmin>} />
        <Route path="auditoria"   element={<RequireSuperAdmin><AdminAuditoriaPage /></RequireSuperAdmin>} />
        <Route path="reportes"    element={<RequireSuperAdmin><AdminReportesPage /></RequireSuperAdmin>} />
        {/* Rutas accesibles a cualquier nivel de admin */}
        <Route path="academico"   element={<AdminAcademicPage />} />
        <Route path="anuncios"    element={<AdminAnunciosPage />} />
        <Route path="solicitudes" element={<AdminSolicitudesPage />} />
        <Route path="voz"         element={<AdminVozPage />} />
        <Route path="tickets"     element={<AdminTicketsPage />} />
        <Route path="solicitudes-soporte" element={<AdminSolicitudesDerivadasPage />} />
      </Route>

      {/* ── Panel de Soporte Técnico ───────────────────── */}
      <Route path="/soporte-panel" element={<RequireSoporte><SoporteShell /></RequireSoporte>}>
        <Route index         element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard"    element={<SoporteDashboardPage />} />
        <Route path="tickets"      element={<SoporteTicketsPage />} />
        <Route path="solicitudes"  element={<SoporteSolicitudesPage />} />
        <Route path="historial"    element={<SoporteHistorialPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
