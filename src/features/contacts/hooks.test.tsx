import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { TestWrapper } from '../../test/mocks/providers';

const { supabaseMock, dbMock, realtimeChannelMock, rpcMock, channelMock, fromMock } = vi.hoisted(() => {
  const channel = { on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis(), send: vi.fn() };
  const from = {
    select: vi.fn().mockReturnThis(), insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(), delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(), neq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(), ilike: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(), single: vi.fn(),
  };
  const rpc = vi.fn();
  return {
    supabaseMock: {
      rpc,
      auth: {
        getSession: vi.fn(), onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
        signOut: vi.fn(),
      },
      channel: vi.fn(() => channel), removeChannel: vi.fn(),
      schema: vi.fn(() => ({ from: vi.fn(() => from) })),
      functions: { invoke: vi.fn() },
      storage: { from: vi.fn(() => ({ upload: vi.fn(), createSignedUrl: vi.fn(), getPublicUrl: vi.fn() })) },
    },
    dbMock: vi.fn(() => ({ from: vi.fn(() => from) })),
    realtimeChannelMock: vi.fn(() => channel),
    rpcMock: rpc,
    channelMock: channel,
    fromMock: from,
  };
});

vi.mock('../../shared/lib/supabase', () => ({
  supabase: supabaseMock as any, db: dbMock, realtimeChannel: realtimeChannelMock,
}));

import { useContacts } from './hooks';

const from = fromMock as any;
const rpc = rpcMock as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  supabaseMock.auth.getSession.mockResolvedValue({
    data: { session: { user: { id: 'user-1', email: 'test@ucvvirtual.edu.pe', user_metadata: { nombre: 'Test' }, app_metadata: {} } } },
    error: null,
  });
  dbMock.mockReturnValue({ from: vi.fn(() => from) });
  rpc.mockResolvedValue({ data: [], error: null });
  realtimeChannelMock.mockReturnValue(channelMock);
  channelMock.on.mockReturnValue(channelMock);
  channelMock.subscribe.mockReturnValue(channelMock);
});

describe('useContacts', () => {
  it('loads empty contacts on mount', async () => {
    rpc.mockImplementation((name: string) => {
      if (name === 'rpc_get_contactos') return { data: [], error: null };
      if (name === 'rpc_get_silenciados') return { data: [], error: null };
      return { data: [], error: null };
    });

    const { result } = renderHook(() => useContacts(), { wrapper: TestWrapper });
    await waitFor(() => { expect(result.current.loading).toBe(false); });
    expect(result.current.contacts).toEqual([]);
  });

  it('subscribes to presence realtime after session loads', async () => {
    rpc.mockImplementation((name: string) => {
      if (name === 'rpc_get_contactos') return { data: [], error: null };
      if (name === 'rpc_get_silenciados') return { data: [], error: null };
      return { data: null, error: null };
    });

    renderHook(() => useContacts(), { wrapper: TestWrapper });
    await waitFor(() => {
      expect(realtimeChannelMock).toHaveBeenCalledWith(expect.stringContaining('presence'));
    });
  });

  it('subscribes to contact changes', async () => {
    rpc.mockImplementation((name: string) => {
      if (name === 'rpc_get_contactos') return { data: [], error: null };
      if (name === 'rpc_get_silenciados') return { data: [], error: null };
      return { data: null, error: null };
    });

    renderHook(() => useContacts(), { wrapper: TestWrapper });
    await waitFor(() => {
      expect(realtimeChannelMock).toHaveBeenCalledWith(expect.stringContaining('contacts:user-1'));
    });
  });

  it('calls setMyPresence with online on mount', async () => {
    rpc.mockImplementation((name: string) => {
      if (name === 'rpc_get_contactos') return { data: [], error: null };
      if (name === 'rpc_get_silenciados') return { data: [], error: null };
      return { data: null, error: null };
    });

    renderHook(() => useContacts(), { wrapper: TestWrapper });
    await waitFor(() => {
      expect(rpc).toHaveBeenCalledWith('rpc_set_presencia', expect.objectContaining({ p_estado: 'online' }));
    });
  });

  it('doRemove removes contact from state', async () => {
    rpc.mockImplementation((name: string) => {
      if (name === 'rpc_get_contactos') return { data: [], error: null };
      if (name === 'rpc_get_silenciados') return { data: [], error: null };
      if (name === 'rpc_get_estados') return { data: [], error: null };
      if (name === 'rpc_eliminar_contacto') return { data: null, error: null };
      return { data: null, error: null };
    });

    const { result } = renderHook(() => useContacts(), { wrapper: TestWrapper });
    await waitFor(() => { expect(result.current.loading).toBe(false); });

    await act(async () => { await result.current.doRemove('c1'); });
    expect(result.current.contacts).toHaveLength(0);
  });
});
