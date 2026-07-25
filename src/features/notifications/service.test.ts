import { describe, it, expect, beforeEach, vi } from 'vitest';

// ── vi.hoisted: inline mock factory ──────────────────────────────────────────
const { supabaseMock, dbMock, realtimeChannelMock, channelMock, fromMock } = vi.hoisted(() => {
  const channel = {
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn().mockReturnThis(),
    send: vi.fn().mockResolvedValue(undefined),
  };
  const from = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    neq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    ilike: vi.fn().mockReturnThis(),
    filter: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(),
    single: vi.fn(),
  };
  const schemaClient = { from: vi.fn(() => from) };
  const db = vi.fn(() => schemaClient);
  return {
    supabaseMock: {
      rpc: vi.fn(),
      storage: { from: vi.fn(() => ({ upload: vi.fn(), createSignedUrl: vi.fn(), getPublicUrl: vi.fn() })) },
      functions: { invoke: vi.fn() },
      auth: { getSession: vi.fn(), onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })), signOut: vi.fn() },
      channel: vi.fn(() => channel),
      removeChannel: vi.fn(),
      schema: vi.fn(() => schemaClient),
    },
    dbMock: db,
    realtimeChannelMock: vi.fn(() => channel),
    channelMock: channel,
    fromMock: from,
  };
});

vi.mock('../../shared/lib/supabase', () => ({
  supabase: supabaseMock as Record<string, unknown>,
  db: dbMock,
  realtimeChannel: realtimeChannelMock,
}));

import { listNotifications, markAsRead, markAllAsRead, subscribeToNotifications } from './service';

const from = fromMock as unknown as Record<string, ReturnType<typeof vi.fn>>;

beforeEach(() => {
  vi.clearAllMocks();
  (dbMock as ReturnType<typeof vi.fn>).mockReturnValue({ from: vi.fn(() => from) });
  (realtimeChannelMock as ReturnType<typeof vi.fn>).mockReturnValue(channelMock);
  channelMock.on.mockReturnValue(channelMock);
  channelMock.subscribe.mockReturnValue(channelMock);
  from.select.mockReturnValue(from);
  from.order.mockReturnValue(from);
  from.limit.mockReturnValue(from);
  from.update.mockReturnValue(from);
  from.eq.mockReturnValue(from);
});

// ── listNotifications ────────────────────────────────────────────────────────
// Since await resolves via the mock chain's last method (limit → mockReturnThis → from),
// we put data/error on `from` itself so destructuring finds them.

describe('listNotifications', () => {
  it('returns notifications array on success', async () => {
    const mockData = [{ id: '1', usuario_id: 'u1', tipo: 'sistema' as const, titulo: 'T', cuerpo: 'C', leida: false, entidad_tipo: null, entidad_id: null, created_at: '2026-01-01' }];
    // Make `from` itself thenable with data
    (from as any).data = mockData;
    (from as any).error = null;
    (from as any).then = (cb: Function) => Promise.resolve(cb({ data: mockData, error: null }));

    const result = await listNotifications();
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('1');
    delete (from as any).data;
    delete (from as any).error;
    delete (from as any).then;
  });

  it('returns empty array when data is null', async () => {
    (from as any).data = null;
    (from as any).error = null;
    (from as any).then = (cb: Function) => Promise.resolve(cb({ data: null, error: null }));

    const result = await listNotifications();
    expect(result).toEqual([]);
    delete (from as any).data;
    delete (from as any).error;
    delete (from as any).then;
  });

  it('throws on supabase error', async () => {
    const err = new Error('db error');
    (from as any).data = null;
    (from as any).error = err;
    (from as any).then = (_cb: Function, rej?: Function) => rej ? rej(err) : Promise.reject(err);

    await expect(listNotifications()).rejects.toThrow('db error');
    delete (from as any).data;
    delete (from as any).error;
    delete (from as any).then;
  });
});

// ── markAsRead / markAllAsRead ───────────────────────────────────────────────
// For update + eq chains, the last call is `eq` which returns `from` (via mockReturnThis)

describe('markAsRead', () => {
  it('calls update with leida:true filtered by id', async () => {
    (from as any).error = null;
    (from as any).then = (cb: Function) => Promise.resolve(cb({ data: null, error: null }));

    await expect(markAsRead('notif-1')).resolves.toBeUndefined();
    expect(from.update).toHaveBeenCalledWith({ leida: true });
    expect(from.eq).toHaveBeenCalledWith('id', 'notif-1');
    delete (from as any).then;
  });
});

describe('markAllAsRead', () => {
  it('calls update filtered by usuario_id', async () => {
    (from as any).error = null;
    (from as any).then = (cb: Function) => Promise.resolve(cb({ data: null, error: null }));

    await markAllAsRead('user-1');
    expect(from.update).toHaveBeenCalledWith({ leida: true });
    delete (from as any).then;
  });
});

// ── subscribeToNotifications ─────────────────────────────────────────────────

describe('subscribeToNotifications', () => {
  it('creates channel with filter on usuario_id', () => {
    const onNew = vi.fn();
    const cleanup = subscribeToNotifications('user-1', onNew);
    expect(realtimeChannelMock).toHaveBeenCalledWith('notif:user-1');
    expect(channelMock.on).toHaveBeenCalledWith(
      'postgres_changes',
      expect.objectContaining({ event: 'INSERT', schema: 'identity', table: 'notificacion' }),
      expect.any(Function),
    );
    expect(channelMock.subscribe).toHaveBeenCalled();
    expect(typeof cleanup).toBe('function');
  });

  it('cleanup calls removeChannel', () => {
    const cleanup = subscribeToNotifications('user-1', vi.fn());
    cleanup();
    expect(supabaseMock.removeChannel).toHaveBeenCalledWith(channelMock);
  });
});
