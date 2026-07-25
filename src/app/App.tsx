import { BrowserRouter } from 'react-router-dom';
import { ErrorBoundary } from './ErrorBoundary';
import { SessionProvider } from './providers/SessionProvider';
import { AppContextProvider } from './providers/ContextProvider';
import { SharedStreamProvider } from './providers/SharedStreamProvider';
import { MembersPanelProvider } from './providers/MembersPanelProvider';
import { CallProvider } from './providers/CallProvider';
import { AppRoutes } from './routes';
import { GlobalSearch } from '../features/search/GlobalSearch';

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <SessionProvider>
          <AppContextProvider>
            <SharedStreamProvider>
              <MembersPanelProvider>
                {/* CallProvider debe ir dentro de SessionProvider y fuera de rutas
                    para que el overlay de llamada sea global y persista entre páginas. */}
                <CallProvider>
                  <AppRoutes />
                  <GlobalSearch />
                </CallProvider>
              </MembersPanelProvider>
            </SharedStreamProvider>
          </AppContextProvider>
        </SessionProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
