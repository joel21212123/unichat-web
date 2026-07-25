import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { TestWrapper } from '../../test/mocks/providers';

const { supabaseMock, dbMock, realtimeChannelMock, channelMock, fromMock } = vi.hoisted(() => {
  const channel = { on: vi.fn().mockReturnThis(), subscribe: vi.fn().mockReturnThis(), send: vi.fn() };
  const from = {
    select: vi.fn().mockReturnThis(), insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(), delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(), maybeSingle: vi.fn(), single: vi.fn(),
  };
  return {
    supabaseMock: {
      auth: {
        getSession: vi.fn(),
        onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
        signOut: vi.fn(),
      },
      channel: vi.fn(() => channel), removeChannel: vi.fn(),
      schema: vi.fn(() => ({ from: vi.fn(() => from) })),
      rpc: vi.fn(), functions: { invoke: vi.fn() },
      storage: { from: vi.fn(() => ({ upload: vi.fn(), createSignedUrl: vi.fn(), getPublicUrl: vi.fn() })) },
    },
    dbMock: vi.fn(() => ({ from: vi.fn(() => from) })),
    realtimeChannelMock: vi.fn(() => channel),
    channelMock: channel,
    fromMock: from,
  };
});

vi.mock('../../shared/lib/supabase', () => ({
  supabase: supabaseMock as any, db: dbMock, realtimeChannel: realtimeChannelMock,
}));

import { useNotifications } from './hooks';

const from = fromMock as any;

beforeEach(() => {
  vi.clearAllMocks();
  supabaseMock.auth.getSession.mockResolvedValue({
    data: { session: { user: { id: 'user-1', email: 'test@ucvvirtual.edu.pe', user_metadata: { nombre: 'Test' }, app_metadata: {} } } },
    error: null,
  });
  dbMock.mockReturnValue({ from: vi.fn(() => from) });
  from.select.mockReturnValue(from);
  from.order.mockReturnValue(from);
  from.limit.mockReturnValue(from);
  from.update.mockReturnValue(from);
  from.eq.mockReturnValue(from);
  realtimeChannelMock.mockReturnValue(channelMock);
  channelMock.on.mockReturnValue(channelMock);
  channelMock.subscribe.mockReturnValue(channelMock);
});

describe('useNotifications', () => {
  it('subscribes to realtime notifications on mount', async () => {
    renderHook(() => useNotifications(), { wrapper: TestWrapper });
    await waitFor(() => {
      expect(realtimeChannelMock).toHaveBeenCalledWith(expect.stringContaining('notif:'));
    });
  });

  it('channel subscribes on mount', async () => {
    renderHook(() => useNotifications(), { wrapper: TestWrapper });
    await waitFor(() => {
      expect(channelMock.subscribe).toHaveBeenCalled();
    });
  });

  it('markRead calls service with notification id', async () => {
    from.eq.mockReturnValue({ ...from, error: null });
    const { result } = renderHook(() => useNotifications(), { wrapper: TestWrapper });
    await waitFor(() => { expect(result.current.loading).toBe(false); });

    await act(async () => { await result.current.markRead('n1'); });
    expect(from.update).toHaveBeenCalledWith({ leida: true });
  });

  it('unmount does not throw', () => {
    const { unmount } = renderHook(() => useNotifications(), { wrapper: TestWrapper });
    expect(() => unmount()).not.toThrow();
  });

  it('unreadCount is zero when no unread items', () => {
    const { result } = renderHook(() => useNotifications(), { wrapper: TestWrapper });
    expect(result.current.unreadCount).toBe(0);
  });
});
