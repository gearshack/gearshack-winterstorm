import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { profile } from '@/test/profile-fixtures';

import { applyProfileChanges, mapProfileRow, profileKeys, useProfile, useUpdateProfile, type Profile } from '../queries';

jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));

type Result = { data: unknown; error: unknown };
let mockResult: Result;
let mockUpdateGate: Promise<void> | null = null;
const mockCalls: { method: string; args: unknown[] }[] = [];

jest.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const method of ['select', 'update', 'eq', 'maybeSingle']) {
        chain[method] = (...args: unknown[]) => {
          mockCalls.push({ method: `${table}.${method}`, args });
          return chain;
        };
      }
      chain.then = async (resolve: (value: Result) => unknown) => {
        if (mockCalls.some((call) => call.method === `${table}.update`) && mockUpdateGate) await mockUpdateGate;
        return resolve(mockResult);
      };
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
  mockUpdateGate = null;
  mockResult = { data: null, error: null };
});
afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

describe('mapProfileRow', () => {
  it('übernimmt die Felder und setzt Standardwerte für fehlende', () => {
    expect(mapProfileRow({ id: 'u1' })).toEqual({
      id: 'u1',
      displayName: null,
      avatarUrl: null,
      avatarCfId: null,
      weightUnit: 'g',
      currency: 'EUR',
      subscriptionTier: 'free',
      subscriptionStatus: 'free',
      trialEndsAt: null,
      accountType: 'standard',
      trailName: null,
      bio: null,
      accountStatus: 'active',
      deletedAt: null,
    });
  });

  it('liest Konto- und Profilfelder', () => {
    const mapped = mapProfileRow({ id: 'u1', display_name: 'Jyn', trail_name: 'Fuchs', bio: 'Hallo', account_status: 'deleted', deleted_at: '2026-12-01T00:00:00Z', preferred_weight_unit: 'oz', preferred_currency: ' usd ' });
    expect(mapped).toMatchObject({ displayName: 'Jyn', trailName: 'Fuchs', bio: 'Hallo', accountStatus: 'deleted', deletedAt: '2026-12-01T00:00:00Z', weightUnit: 'oz', currency: 'usd' });
  });

  it('liest das Ende der Testphase', () => {
    expect(mapProfileRow({ id: 'u1', subscription_status: 'trial', trial_ends_at: '2027-01-13T16:38:52.994356+00:00' })).toMatchObject({ subscriptionStatus: 'trial', trialEndsAt: '2027-01-13T16:38:52.994356+00:00' });
  });

  it('fällt bei unbekannter Einheit auf Gramm zurück und liefert bei Müll null', () => {
    expect(mapProfileRow({ id: 'u1', preferred_weight_unit: 'stone' })?.weightUnit).toBe('g');
    expect(mapProfileRow(null)).toBeNull();
    expect(mapProfileRow({ display_name: 'ohne id' })).toBeNull();
  });
});

describe('applyProfileChanges', () => {
  it('wendet gesetzte Felder an und lässt den Rest', () => {
    const next = applyProfileChanges(profile({ displayName: 'Alt', trailName: 'X', bio: 'Y' }), { display_name: 'Neu', preferred_weight_unit: 'kg' });
    expect(next).toMatchObject({ displayName: 'Neu', trailName: 'X', bio: 'Y', weightUnit: 'kg', currency: 'EUR' });
  });

  it('kann Spitzname und Beschreibung mit null leeren', () => {
    const next = applyProfileChanges(profile({ trailName: 'X', bio: 'Y' }), { trail_name: null, bio: null });
    expect(next.trailName).toBeNull();
    expect(next.bio).toBeNull();
  });
});

describe('useProfile', () => {
  it('lädt das eigene Profil', async () => {
    const { wrapper } = setup();
    mockResult = { data: { id: 'u1', display_name: 'Jyn' }, error: null };
    const { result } = await renderHook(() => useProfile(), { wrapper });
    await waitFor(() => expect(result.current.data?.displayName).toBe('Jyn'));
    expect(mockCalls).toContainEqual({ method: 'profiles.eq', args: ['id', 'u1'] });
  });
});

describe('useUpdateProfile', () => {
  it('schreibt die Änderung und zeigt sie sofort', async () => {
    const { client, wrapper } = setup();
    client.setQueryData<Profile | null>(profileKeys.detail('u1'), profile({ id: 'u1', weightUnit: 'g' }));
    let release: () => void = () => {};
    mockUpdateGate = new Promise<void>((resolve) => (release = resolve));
    const { result } = await renderHook(() => useUpdateProfile(), { wrapper });

    let pending: Promise<void> | undefined;
    await act(async () => {
      pending = result.current.mutateAsync({ preferred_weight_unit: 'oz' });
    });
    // Noch nicht gespeichert, aber schon sichtbar.
    expect(client.getQueryData<Profile>(profileKeys.detail('u1'))?.weightUnit).toBe('oz');
    await act(async () => {
      release();
      await pending;
    });
    expect(mockCalls.find((call) => call.method === 'profiles.update')?.args[0]).toEqual({ preferred_weight_unit: 'oz' });
  });

  it('kehrt bei einem Fehler zum alten Stand zurück', async () => {
    const { client, wrapper } = setup();
    client.setQueryData<Profile | null>(profileKeys.detail('u1'), profile({ id: 'u1', currency: 'EUR' }));
    mockResult = { data: null, error: { message: 'rls' } };
    const { result } = await renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ preferred_currency: 'USD' })).rejects.toEqual({ message: 'rls' });
    });
    expect(client.getQueryData<Profile>(profileKeys.detail('u1'))?.currency).toBe('EUR');
  });
});
