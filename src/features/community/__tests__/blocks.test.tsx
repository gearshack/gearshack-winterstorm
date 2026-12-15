import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { blockKeys, useBlockedUserIds, useBlockUser } from '../blocks';

jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));

type Result = { data: unknown; error: unknown };
let mockResult: Result;
const mockCalls: { method: string; args: unknown[] }[] = [];

jest.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const method of ['select', 'insert', 'eq', 'range']) {
        chain[method] = (...args: unknown[]) => {
          mockCalls.push({ method: `${table}.${method}`, args });
          return chain;
        };
      }
      chain.then = (resolve: (value: Result) => unknown) => resolve(mockResult);
      return chain;
    },
  },
}));

const clients: QueryClient[] = [];
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper };
}

beforeEach(() => {
  mockCalls.length = 0;
  mockResult = { data: null, error: null };
});
afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

describe('useBlockedUserIds', () => {
  it('lädt die Liste der Blockierten des Nutzers', async () => {
    const { wrapper } = setup();
    mockResult = { data: [{ blocked_id: 'a' }, { blocked_id: 'b' }, { blocked_id: null }], error: null };
    const { result } = await renderHook(() => useBlockedUserIds(), { wrapper });
    await waitFor(() => expect(result.current.blocked.size).toBe(2));
    expect(result.current.blocked.has('a')).toBe(true);
    expect(mockCalls).toContainEqual({ method: 'user_blocks.eq', args: ['user_id', 'u1'] });
  });

  it('ist ohne Daten und bei einem Fehler leer, statt etwas auszublenden', async () => {
    const { wrapper } = setup();
    mockResult = { data: null, error: { message: 'kaputt' } };
    const { result } = await renderHook(() => useBlockedUserIds(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.blocked.size).toBe(0);
  });
});

describe('useBlockUser', () => {
  it('trägt den Nutzer ein und blendet ihn sofort aus', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(blockKeys.all('u1'), ['a']);
    const { result } = await renderHook(() => useBlockUser(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync('b');
    });
    expect(mockCalls).toContainEqual({ method: 'user_blocks.insert', args: [{ user_id: 'u1', blocked_id: 'b' }] });
    expect(client.getQueryData(blockKeys.all('u1'))).toEqual(['a', 'b']);
  });

  it('wertet "schon blockiert" (23505) als erledigt', async () => {
    const { wrapper } = setup();
    mockResult = { data: null, error: { code: '23505', message: 'duplicate key' } };
    const { result } = await renderHook(() => useBlockUser(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync('b')).resolves.toBeUndefined();
    });
  });

  it('reicht andere Fehler weiter', async () => {
    const { wrapper } = setup();
    mockResult = { data: null, error: { code: '42501', message: 'rls' } };
    const { result } = await renderHook(() => useBlockUser(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync('b')).rejects.toEqual({ code: '42501', message: 'rls' });
    });
  });
});
