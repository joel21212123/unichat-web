import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { SessionProvider } from '../../app/providers/SessionProvider';
import { AppContextProvider } from '../../app/providers/ContextProvider';

export function TestWrapper({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter>
      <SessionProvider>
        <AppContextProvider>
          {children}
        </AppContextProvider>
      </SessionProvider>
    </MemoryRouter>
  );
}
