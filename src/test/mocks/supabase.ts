import { vi } from 'vitest';

/**
 * Centralized mock factory for the Supabase client.
 * Every test that mocks `src/shared/lib/supabase.ts` uses this.
 *
 * Usage in test files:
 *   const { supabaseMock, rpcMock, channelMock, ... } = vi.hoisted(() => {
 *     const m = createSupabaseMock();
 *     return m;
 *   });
 *   vi.mock('../../shared/lib/supabase', () => ({
 *     supabase: supabaseMock as any,
 *     db: dbMock,
 *     realtimeChannel: realtimeChannelMock,
 *   }));
 */

export interface SupabaseMocks {
  supabaseMock: Record<string, any>;
  dbMock: ReturnType<typeof vi.fn>;
  realtimeChannelMock: ReturnType<typeof vi.fn>;
  authMock: Record<string, any>;
  rpcMock: ReturnType<typeof vi.fn>;
  storageMock: Record<string, any>;
  storageFromMock: Record<string, any>;
  functionsMock: Record<string, any>;
  channelMock: Record<string, any>;
  schemaMock: Record<string, any>;
  fromMock: Record<string, any>;
}

export function createSupabaseMock(): SupabaseMocks {
  // │ Channel mock (for realtimeChannel → channel)
  const channelMock = {
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn().mockReturnThis(),
    send: vi.fn().mockResolvedValue(undefined),
  };

  // │ Storage.from mock
  const storageFromMock = {
    upload: vi.fn(),
    createSignedUrl: vi.fn(),
    getPublicUrl: vi.fn(),
  };

  const storageMock = {
    from: vi.fn().mockReturnValue(storageFromMock),
  };

  // │ Edge Functions mock
  const functionsMock = {
    invoke: vi.fn(),
  };

  // │ Auth mock
  const authMock = {
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    verifyOtp: vi.fn(),
    signInWithOtp: vi.fn(),
    getSession: vi.fn(),
    getUser: vi.fn(),
    onAuthStateChange: vi.fn().mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    }),
    updateUser: vi.fn(),
  };

  // │ RPC mock
  const rpcMock = vi.fn();

  // │ From (query builder) — each method returns `this` for chaining
  function createFromMock() {
    return {
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      upsert: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      neq: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      ilike: vi.fn().mockReturnThis(),
      filter: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(),
      single: vi.fn(),
      match: vi.fn().mockReturnThis(),
      not: vi.fn().mockReturnThis(),
    };
  }

  const schemaMock = createFromMock();

  // │ db(schema) mock — returns a from() builder
  const dbMock = vi.fn().mockReturnValue(schemaMock);

  // │ realtimeChannel factory mock
  const realtimeChannelMock = vi.fn().mockReturnValue(channelMock);

  // │ supabase.schema() mock — returns a from() builder
  const supabaseSchemaMock = vi.fn().mockReturnValue(schemaMock);

  // │ The supabase client itself
  const supabaseMock = {
    auth: authMock,
    rpc: rpcMock,
    storage: storageMock,
    functions: functionsMock,
    channel: vi.fn().mockReturnValue(channelMock),
    removeChannel: vi.fn(),
    schema: supabaseSchemaMock,
  };

  return {
    supabaseMock,
    dbMock,
    realtimeChannelMock,
    authMock,
    rpcMock,
    storageMock,
    storageFromMock,
    functionsMock,
    channelMock,
    schemaMock,
    fromMock: schemaMock,
  };
}
