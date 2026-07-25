import { describe, it, expect, beforeEach, vi } from 'vitest';

// ── vi.hoisted: inline mock factory ──────────────────────────────────────────
const { supabaseMock, dbMock, realtimeChannelMock, rpcMock, channelMock, fromMock } = vi.hoisted(() => {
  const channel = {
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn().mockReturnThis(),
    send: vi.fn().mockResolvedValue(undefined),
  };
  const rpc = vi.fn();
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
  // db('schema') returns a schema-scoped client with .from()
  const schemaClient = { from: vi.fn(() => from) };
  const db = vi.fn(() => schemaClient);
  return {
    supabaseMock: {
      rpc,  // ← same reference as rpcMock
      storage: { from: vi.fn(() => ({ upload: vi.fn(), createSignedUrl: vi.fn(), getPublicUrl: vi.fn() })) },
      functions: { invoke: vi.fn() },
      auth: { getSession: vi.fn(), onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })), signOut: vi.fn() },
      channel: vi.fn(() => channel),
      removeChannel: vi.fn(),
      schema: vi.fn(() => schemaClient),
    },
    dbMock: db,
    realtimeChannelMock: vi.fn(() => channel),
    rpcMock: rpc,
    channelMock: channel,
    fromMock: from,
  };
});

vi.mock('../../shared/lib/supabase', () => ({
  supabase: supabaseMock as Record<string, unknown>,
  db: dbMock,
  realtimeChannel: realtimeChannelMock,
}));

import {
  fetchContacts,
  searchUsers,
  sendRequest,
  acceptRequest,
  rejectRequest,
  removeContact,
  silenceUser,
  unsilenceUser,
  fetchRelacion,
  setMyPresence,
  subscribeToPresence,
  subscribeToContactChanges,
} from './service';

const from = (fromMock as unknown) as typeof fromMock;

beforeEach(() => {
  vi.clearAllMocks();
  (dbMock as ReturnType<typeof vi.fn>).mockReturnValue({ from: vi.fn(() => from) });
  (realtimeChannelMock as ReturnType<typeof vi.fn>).mockReturnValue(channelMock);
  channelMock.on.mockReturnValue(channelMock);
  channelMock.subscribe.mockReturnValue(channelMock);
  (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({ data: [], error: null });

  from.select.mockReturnValue(from);
  from.insert.mockReturnValue(from);
  from.ilike.mockReturnValue(from);
  from.neq.mockReturnValue(from);
  from.eq.mockReturnValue(from);
  from.in.mockReturnValue(from);
  from.limit.mockReturnValue(from);
  from.order.mockReturnValue(from);
});

// ── fetchContacts ────────────────────────────────────────────────────────────

describe('fetchContacts', () => {
  it('returns empty array when rpc returns no rows', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockImplementation((name: string) => {
      if (name === 'rpc_get_contactos') return { data: [], error: null };
      if (name === 'rpc_get_silenciados') return { data: [], error: null };
      return { data: [], error: null };
    });
    const result = await fetchContacts('user-1');
    expect(result).toEqual([]);
  });

  it('throws on rpc error', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({ data: null, error: new Error('rpc fail') });
    await expect(fetchContacts('user-1')).rejects.toThrow('rpc fail');
  });
});

// ── searchUsers ──────────────────────────────────────────────────────────────

describe('searchUsers', () => {
  it('returns empty array for empty query', async () => {
    expect(await searchUsers('  ', 'user-1')).toEqual([]);
  });
});

// ── sendRequest ──────────────────────────────────────────────────────────────

describe('sendRequest', () => {
  it('calls rpc_enviar_solicitud', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({ data: null, error: null });
    // insert returns something with .catch() — the sendRequest code does insert({...}).catch(()=>{})
    from.insert.mockReturnValue({ ...from, error: null, catch: vi.fn((cb: Function) => cb?.()) });
    await sendRequest('user-1', 'user-2', 'Alice');
    expect(rpcMock).toHaveBeenCalledWith('rpc_enviar_solicitud', {
      p_solicitante: 'user-1', p_receptor: 'user-2',
    });
  });

  it('throws on rpc error', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({ data: null, error: new Error('dup') });
    await expect(sendRequest('user-1', 'user-2')).rejects.toThrow('dup');
  });
});

// ── acceptRequest ────────────────────────────────────────────────────────────

describe('acceptRequest', () => {
  it('calls rpc_aceptar_solicitud', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({ data: null, error: null });
    await acceptRequest('user-1', 'user-2');
    expect(rpcMock).toHaveBeenCalledWith('rpc_aceptar_solicitud', {
      p_solicitante: 'user-2', p_receptor: 'user-1',
    });
  });
});

// ── rejectRequest ────────────────────────────────────────────────────────────

describe('rejectRequest', () => {
  it('throws on rpc error', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({ data: null, error: new Error('fail') });
    await expect(rejectRequest('user-1', 'user-2')).rejects.toThrow('fail');
  });
});

// ── action wrappers ──────────────────────────────────────────────────────────

describe('removeContact', () => {
  it('calls rpc_eliminar_contacto', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({ data: null, error: null });
    await removeContact('user-1', 'user-2');
    expect(rpcMock).toHaveBeenCalledWith('rpc_eliminar_contacto', { p_user1: 'user-1', p_user2: 'user-2' });
  });
});

describe('silenceUser', () => {
  it('calls rpc_silenciar', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({ data: null, error: null });
    await silenceUser('user-1', 'user-2');
    expect(rpcMock).toHaveBeenCalledWith('rpc_silenciar', { p_user_id: 'user-1', p_target_id: 'user-2' });
  });
});

describe('unsilenceUser', () => {
  it('calls rpc_desilenciar', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({ data: null, error: null });
    await unsilenceUser('user-1', 'user-2');
    expect(rpcMock).toHaveBeenCalledWith('rpc_desilenciar', { p_user_id: 'user-1', p_target_id: 'user-2' });
  });
});

// ── fetchRelacion ────────────────────────────────────────────────────────────

describe('fetchRelacion', () => {
  it('returns null/null when no data', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({ data: [], error: null });
    const result = await fetchRelacion('user-1', 'user-2');
    expect(result).toEqual({ relacion: null, solicitanteId: null });
  });

  it('returns aceptado', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: [{ solicitante_id: 'user-1', receptor_id: 'user-2', estado: 'aceptado' }],
      error: null,
    });
    const r = await fetchRelacion('user-1', 'user-2');
    expect(r.relacion).toBe('aceptado');
  });

  it('returns pendiente_enviada when user is solicitante', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: [{ solicitante_id: 'user-1', receptor_id: 'user-2', estado: 'pendiente' }],
      error: null,
    });
    expect((await fetchRelacion('user-1', 'user-2')).relacion).toBe('pendiente_enviada');
  });

  it('returns pendiente_recibida when user is receptor', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: [{ solicitante_id: 'user-2', receptor_id: 'user-1', estado: 'pendiente' }],
      error: null,
    });
    expect((await fetchRelacion('user-1', 'user-2')).relacion).toBe('pendiente_recibida');
  });
});

// ── setMyPresence ────────────────────────────────────────────────────────────

describe('setMyPresence', () => {
  it('calls rpc_set_presencia', async () => {
    (rpcMock as ReturnType<typeof vi.fn>).mockResolvedValue({ data: null, error: null });
    await setMyPresence('user-1', 'online');
    expect(rpcMock).toHaveBeenCalledWith('rpc_set_presencia', { p_user_id: 'user-1', p_estado: 'online' });
  });
});

// ── realtime subscribers ─────────────────────────────────────────────────────

describe('subscribeToPresence', () => {
  it('creates channel on social.estado_usuario', () => {
    const cleanup = subscribeToPresence(vi.fn());
    expect(realtimeChannelMock).toHaveBeenCalledWith(expect.stringContaining('presence:estado_usuario'));
    expect(typeof cleanup).toBe('function');
  });
});

describe('subscribeToContactChanges', () => {
  it('creates channel on social.contacto', () => {
    const cleanup = subscribeToContactChanges('user-1', vi.fn());
    expect(realtimeChannelMock).toHaveBeenCalledWith(expect.stringContaining('contacts:user-1'));
    expect(typeof cleanup).toBe('function');
  });
});
