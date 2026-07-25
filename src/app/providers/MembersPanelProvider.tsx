import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

interface MembersPanelContextValue {
  showMembers: boolean;
  toggleMembers: () => void;
}

const Ctx = createContext<MembersPanelContextValue | undefined>(undefined);

export function MembersPanelProvider({ children }: { children: ReactNode }) {
  const [showMembers, setShowMembers] = useState(false);
  const toggleMembers = useCallback(() => setShowMembers((v) => !v), []);
  const value = useMemo(() => ({ showMembers, toggleMembers }), [showMembers, toggleMembers]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMembers() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useMembers debe usarse dentro de <MembersPanelProvider />');
  return v;
}
