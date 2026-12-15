import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { blockKeys, useBlockedUsers, useUnblockUser, type BlockedUser } from '../blocks';

jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));

type Result = { data: unknown; error: unknown };
/** Antworten je Tabelle, damit Blockier-Liste und Profile getrennt vorgegeben werden können. */
let mockResults: Record<string, Result>;
const mockCalls: { method: string; args: unknown[] }[] = [];

jest.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const method of ['select', 'delete', 'eq', 'in', 'order', 'range']) {
        chain[method] = (...args: unknown[]) => {
          mockCalls.push({ method: `${table}.${method}`, args });
          return chain;
        };
      }
      chain.then = (resolve: (value: Result) => unknown) => resolve(mockResults[table] ?? { data: null, error: null });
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
  mockResults = {};
});
afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

describe('useBlockedUsers', () => {
  it('verbindet die Blockierten mit Namen und Bild, neueste zuerst', async () => {
    const { wrapper } = setup();
    mockResults = {
      user_blocks: { data: [{ blocked_id: 'a', created_at: '2026-12-02' }, { blocked_id: 'b', created_at: '2026-12-01' }], error: null },
      v_profiles_public: { data: [{ id: 'b', display_name: 'Bea', avatar_url: 'https://x/b.png' }], error: null },
    };
    const { result, unmount } = await renderHook(() => useBlockedUsers(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(2));

    // Ein gelöschtes Profil fehlt in der Ansicht, bleibt aber in der Liste (ohne Namen), damit man entsperren kann.
    expect(result.current.data).toEqual([
      { id: 'a', name: null, avatar: null },
      { id: 'b', name: 'Bea', avatar: 'https://x/b.png' },
    ]);
    expect(mockCalls).toContainEqual({ method: 'user_blocks.order', args: ['created_at', { ascending: false }] });
    expect(mockCalls).toContainEqual({ method: 'v_profiles_public.in', args: ['id', ['a', 'b']] });
    await unmount();
  });

  it('fragt keine Profile ab, wenn niemand blockiert ist', async () => {
    const { wrapper } = setup();
    mockResults = { user_blocks: { data: [], error: null } };
    const { result, unmount } = await renderHook(() => useBlockedUsers(), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([]));
    expect(mockCalls.some((call) => call.method.startsWith('v_profiles_public'))).toBe(false);
    await unmount();
  });

  it('meldet einen Fehler der Profilabfrage', async () => {
    const { wrapper } = setup();
    mockResults = {
      user_blocks: { data: [{ blocked_id: 'a' }], error: null },
      v_profiles_public: { data: null, error: { message: 'kaputt' } },
    };
    const { result, unmount } = await renderHook(() => useBlockedUsers(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    await unmount();
  });
});

describe('useUnblockUser', () => {
  it('hebt die Sperre auf und entfernt den Nutzer sofort aus beiden Listen', async () => {
    const { client, wrapper } = setup();
    const users: BlockedUser[] = [
      { id: 'a', name: 'Ann', avatar: null },
      { id: 'b', name: 'Bea', avatar: null },
    ];
    client.setQueryData(blockKeys.all('u1'), ['a', 'b']);
    client.setQueryData([...blockKeys.all('u1'), 'profiles'], users);
    const { result } = await renderHook(() => useUnblockUser(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync('a');
    });

    expect(mockCalls).toContainEqual({ method: 'user_blocks.eq', args: ['user_id', 'u1'] });
    expect(mockCalls).toContainEqual({ method: 'user_blocks.eq', args: ['blocked_id', 'a'] });
    expect(client.getQueryData(blockKeys.all('u1'))).toEqual(['b']);
    expect(client.getQueryData([...blockKeys.all('u1'), 'profiles'])).toEqual([users[1]]);
  });

  it('lässt die Listen unverändert, wenn das Löschen scheitert', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(blockKeys.all('u1'), ['a']);
    mockResults = { user_blocks: { data: null, error: { message: 'rls' } } };
    const { result } = await renderHook(() => useUnblockUser(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync('a')).rejects.toEqual({ message: 'rls' });
    });
    expect(client.getQueryData(blockKeys.all('u1'))).toEqual(['a']);
  });
});
