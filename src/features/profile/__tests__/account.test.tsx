import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { AccountError, canRestoreAccount, DELETION_GRACE_DAYS, deletionDate, useDeleteAccount, useRestoreAccount } from '../account';
import { profileKeys } from '../queries';

jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));

type Result = { data: unknown; error: unknown };
let mockResult: Result;
const mockCalls: { method: string; args: unknown[] }[] = [];
const mockSignOut = jest.fn(async () => ({ error: null }));

jest.mock('@/lib/supabase/client', () => ({
  supabase: {
    auth: { signOut: () => mockSignOut() },
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const method of ['select', 'update', 'eq', 'single']) {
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
  mockSignOut.mockClear();
  mockResult = { data: null, error: null };
});
afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
  jest.useRealTimers();
});

describe('deletionDate', () => {
  it('liegt 30 Tage nach dem Vormerken, auf Mitternacht UTC', () => {
    expect(DELETION_GRACE_DAYS).toBe(30);
    expect(deletionDate('2026-12-15T20:23:05Z')?.toISOString()).toBe('2027-01-14T00:00:00.000Z');
  });

  it('rechnet über Monats- und Jahresgrenzen', () => {
    expect(deletionDate('2026-01-31T10:00:00Z')?.toISOString()).toBe('2026-03-02T00:00:00.000Z');
  });

  it('liefert null ohne oder mit unlesbarem Zeitpunkt', () => {
    expect(deletionDate(null)).toBeNull();
    expect(deletionDate(undefined)).toBeNull();
    expect(deletionDate('gestern')).toBeNull();
  });
});

describe('canRestoreAccount', () => {
  const deletedAt = '2026-12-01T12:00:00Z';

  it('erlaubt das Wiederherstellen innerhalb der Frist', () => {
    expect(canRestoreAccount(deletedAt, new Date('2026-12-15T00:00:00Z'))).toBe(true);
    expect(canRestoreAccount(deletedAt, new Date('2026-12-31T12:00:00Z'))).toBe(true);
  });

  it('verweigert es nach der Frist', () => {
    expect(canRestoreAccount(deletedAt, new Date('2026-12-31T12:00:01Z'))).toBe(false);
  });

  it('verweigert es ohne gültigen Zeitpunkt', () => {
    expect(canRestoreAccount(null)).toBe(false);
    expect(canRestoreAccount('kaputt')).toBe(false);
  });
});

describe('useDeleteAccount', () => {
  it('merkt das Konto vor, meldet ab und räumt den Zwischenspeicher', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(['inventory', 'u1'], ['etwas']);
    mockResult = { data: { account_status: 'deleted' }, error: null };
    const { result } = await renderHook(() => useDeleteAccount(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync();
    });

    const update = mockCalls.find((call) => call.method === 'profiles.update');
    expect(update?.args[0]).toMatchObject({ account_status: 'deleted' });
    expect(typeof (update?.args[0] as { deleted_at: string }).deleted_at).toBe('string');
    expect(mockCalls).toContainEqual({ method: 'profiles.eq', args: ['id', 'u1'] });
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(client.getQueryData(['inventory', 'u1'])).toBeUndefined();
  });

  it('erkennt ein gesperrtes Konto daran, dass die Datenbank den Status zurücksetzt', async () => {
    const { wrapper } = setup();
    mockResult = { data: { account_status: 'suspended' }, error: null };
    const { result } = await renderHook(() => useDeleteAccount(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync()).rejects.toMatchObject({ kind: 'sanctioned' });
    });
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('meldet bei einem Datenbankfehler nicht ab', async () => {
    const { wrapper } = setup();
    mockResult = { data: null, error: { message: 'offline' } };
    const { result } = await renderHook(() => useDeleteAccount(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync()).rejects.toEqual({ message: 'offline' });
    });
    expect(mockSignOut).not.toHaveBeenCalled();
  });
});

describe('useRestoreAccount', () => {
  it('nimmt die Löschung zurück und lädt das Profil neu', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(profileKeys.detail('u1'), { id: 'u1' });
    mockResult = { data: { account_status: 'active' }, error: null };
    const { result } = await renderHook(() => useRestoreAccount(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(new Date().toISOString());
    });

    const update = mockCalls.find((call) => call.method === 'profiles.update');
    expect(update?.args[0]).toEqual({ account_status: 'active', deleted_at: null });
    expect(client.getQueryState(profileKeys.detail('u1'))?.isInvalidated).toBe(true);
  });

  it('lehnt nach Ablauf der Frist ab, ohne die Datenbank anzufassen', async () => {
    const { wrapper } = setup();
    const { result } = await renderHook(() => useRestoreAccount(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync('2020-01-01T00:00:00Z')).rejects.toBeInstanceOf(AccountError);
    });
    expect(mockCalls).toHaveLength(0);
  });

  it('erkennt ein gesperrtes Konto', async () => {
    const { wrapper } = setup();
    mockResult = { data: { account_status: 'deleted' }, error: null };
    const { result } = await renderHook(() => useRestoreAccount(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(new Date().toISOString())).rejects.toMatchObject({ kind: 'sanctioned' });
    });
  });
});
