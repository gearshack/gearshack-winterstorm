import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { fetchFlagData, useFeatureFlag } from '../queries';

jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));

type Result = { data: unknown; error: unknown };
const mockResults: Record<string, Result> = {};

jest.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const method of ['select', 'eq', 'maybeSingle']) chain[method] = () => chain;
      chain.then = (resolve: (value: Result) => unknown) => resolve(mockResults[table] ?? { data: null, error: null });
      return chain;
    },
  },
}));

const clients: QueryClient[] = [];
const wrapper = ({ children }: { children: ReactNode }) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};

afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

beforeEach(() => {
  for (const key of Object.keys(mockResults)) delete mockResults[key];
  mockResults.feature_flags = {
    data: [
      { feature_key: 'trip_reports', is_enabled: false, allowed_groups: [], parent_feature_key: null },
      { feature_key: 'wiki', is_enabled: true, allowed_groups: [], parent_feature_key: null },
    ],
    error: null,
  };
  mockResults.profiles = { data: { role: 'user', subscription_status: 'free', trial_ends_at: null, account_type: 'standard', is_beta: false }, error: null };
  mockResults.feature_flag_overrides = { data: [], error: null };
});

describe('fetchFlagData', () => {
  it('lädt Schalter, Profil und Überschreibungen', async () => {
    mockResults.feature_flag_overrides = { data: [{ feature_key: 'trip_reports', is_enabled: true }, { feature_key: 5 }], error: null };
    const data = await fetchFlagData('u1');
    expect(data.flags).toHaveLength(2);
    expect(data.user?.role).toBe('user');
    expect(data.overrides).toEqual([['trip_reports', true]]);
  });

  it('behandelt eine nicht lesbare Überschreibungstabelle als "keine Überschreibung"', async () => {
    mockResults.feature_flag_overrides = { data: null, error: new Error('rls') };
    await expect(fetchFlagData('u1')).resolves.toMatchObject({ overrides: [] });
  });

  it('wirft, wenn die Schalter nicht geladen werden können', async () => {
    mockResults.feature_flags = { data: null, error: new Error('offline') };
    await expect(fetchFlagData('u1')).rejects.toThrow('offline');
  });
});

describe('useFeatureFlag', () => {
  it('meldet erst "lädt", dann den Wert des Schalters', async () => {
    const { result } = await renderHook(() => ({ trips: useFeatureFlag('trip_reports'), wiki: useFeatureFlag('wiki') }), { wrapper });
    expect(result.current.trips).toEqual({ enabled: false, isLoading: true });
    await waitFor(() => expect(result.current.wiki.isLoading).toBe(false));
    expect(result.current.wiki.enabled).toBe(true);
    expect(result.current.trips.enabled).toBe(false);
  });

  it('gilt bei Ladefehler und unbekanntem Schlüssel als aus', async () => {
    mockResults.feature_flags = { data: null, error: new Error('offline') };
    const { result } = await renderHook(() => useFeatureFlag('wiki'), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.enabled).toBe(false);
  });
});
