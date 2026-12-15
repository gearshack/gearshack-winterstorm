import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { vipLoadoutRow, vipProfile, vipRow } from '@/test/vip-fixtures';
import { calls, resetSupabaseMock, setResult } from '@/test/supabase-mock';

import { useToggleVipFollow, useVip, useVipLoadout, useVipLoadouts, useVips, vipKeys, type VipProfile } from '../queries';

jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));
jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test/supabase-mock').clientModule);

const clients: QueryClient[] = [];
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper };
}

const called = (method: string) => calls.filter((call) => call.method === method).map((call) => call.args);

beforeEach(() => resetSupabaseMock());
afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

describe('useVips', () => {
  it('lädt das Verzeichnis ohne archivierte, Hervorgehobene zuerst', async () => {
    const { wrapper } = setup();
    setResult('vip_accounts', { data: [vipRow({ id: 'a' }), vipRow({ id: 'b', is_featured: false })], error: null });
    const { result, unmount } = await renderHook(() => useVips(''), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    expect(called('vip_accounts.is')).toContainEqual(['archived_at', null]);
    expect(called('vip_accounts.order')).toEqual([['is_featured', { ascending: false }], ['created_at', { ascending: false }]]);
    expect(called('vip_accounts.range')).toContainEqual([0, 49]);
    expect(called('vip_accounts.or')).toHaveLength(0);
    await unmount();
  });

  it('sucht nach Name und Beschreibung mit entschärftem Begriff', async () => {
    const { wrapper } = setup();
    setResult('vip_accounts', { data: [], error: null });
    const { result, unmount } = await renderHook(() => useVips('50%,off'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(called('vip_accounts.or')).toEqual([['name.ilike.%50\\%off%,bio.ilike.%50\\%off%']]);
    await unmount();
  });

  it('meldet einen Fehler', async () => {
    const { wrapper } = setup();
    setResult('vip_accounts', { data: null, error: { message: 'kaputt' } });
    const { result, unmount } = await renderHook(() => useVips(''), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    await unmount();
  });
});

describe('useVip', () => {
  it('lädt das Profil über den Slug und prüft, ob der Nutzer folgt', async () => {
    const { wrapper } = setup();
    setResult('vip_accounts', { data: [vipRow()], error: null });
    setResult('vip_follows', { data: [{ vip_id: 'v1' }], error: null });
    const { result, unmount } = await renderHook(() => useVip('devin-backcountry-exposure'), { wrapper });
    await waitFor(() => expect(result.current.data?.isFollowing).toBe(true));
    expect(called('vip_accounts.eq')).toContainEqual(['slug', 'devin-backcountry-exposure']);
    expect(called('vip_follows.eq')).toEqual(expect.arrayContaining([['follower_id', 'u1'], ['vip_id', 'v1']]));
    await unmount();
  });

  it('zeigt "folgt nicht", wenn es keine Zeile gibt', async () => {
    const { wrapper } = setup();
    setResult('vip_accounts', { data: [vipRow()], error: null });
    setResult('vip_follows', { data: [], error: null });
    const { result, unmount } = await renderHook(() => useVip('devin-backcountry-exposure'), { wrapper });
    await waitFor(() => expect(result.current.data?.isFollowing).toBe(false));
    await unmount();
  });

  it('liefert null für einen unbekannten Slug, ohne nach Folgen zu fragen', async () => {
    const { wrapper } = setup();
    setResult('vip_accounts', { data: [], error: null });
    const { result, unmount } = await renderHook(() => useVip('gibt-es-nicht'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
    expect(called('vip_follows.select')).toHaveLength(0);
    await unmount();
  });

  it('fragt ohne Slug nicht', async () => {
    const { wrapper } = setup();
    const { result, unmount } = await renderHook(() => useVip(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    await unmount();
  });

  it('meldet Fehler beim Profil und beim Folgen', async () => {
    const first = setup();
    setResult('vip_accounts', { data: null, error: { message: 'kaputt' } });
    const one = await renderHook(() => useVip('devin-backcountry-exposure'), { wrapper: first.wrapper });
    await waitFor(() => expect(one.result.current.isError).toBe(true));
    await one.unmount();

    const second = setup();
    setResult('vip_accounts', { data: [vipRow()], error: null });
    setResult('vip_follows', { data: null, error: { message: 'kaputt' } });
    const two = await renderHook(() => useVip('devin-backcountry-exposure'), { wrapper: second.wrapper });
    await waitFor(() => expect(two.result.current.isError).toBe(true));
    await two.unmount();
  });
});

describe('useVipLoadouts', () => {
  it('liest die öffentlichen Packlisten des Kontos, das den VIP-Eintrag beansprucht hat', async () => {
    const { wrapper } = setup();
    setResult('loadouts', { data: [vipLoadoutRow()], error: null });
    const { result, unmount } = await renderHook(() => useVipLoadouts('u9'), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(called('loadouts.eq')).toEqual(expect.arrayContaining([['user_id', 'u9'], ['is_vip_loadout', true]]));
    await unmount();
  });

  it('fragt ohne Konto nicht (kuratierte Profile haben keine Packlisten)', async () => {
    const { wrapper } = setup();
    const { result, unmount } = await renderHook(() => useVipLoadouts(null), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(called('loadouts.select')).toHaveLength(0);
    await unmount();
  });
});

describe('useVipLoadout', () => {
  const detailRow = (overrides: Record<string, unknown> = {}) => ({
    id: 'l1',
    name: 'PCT 2026 base kit',
    description: null,
    trip_date: null,
    activity_types: ['hiking'],
    seasons: ['summer'],
    is_vip_loadout: true,
    created_at: '2026-11-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    hero: null,
    loadout_items: [{ id: 'i1', loadout_id: 'l1', gear_item_id: null, item_type: 'reference', quantity: 1, sort_order: 0, ref_name: 'Zpacks Duplex', ref_weight_g: 539 }],
    source_attribution: { type: 'youtube', url: 'https://www.youtube.com/watch?v=abcdefghijk' },
    ...overrides,
  });

  it('lädt Packliste mit Einträgen und Quelle, nur wenn sie als VIP-Packliste gekennzeichnet ist', async () => {
    const { wrapper } = setup();
    setResult('loadouts', { data: [detailRow()], error: null });
    const { result, unmount } = await renderHook(() => useVipLoadout('l1'), { wrapper });
    await waitFor(() => expect(result.current.data?.loadout.id).toBe('l1'));
    expect(result.current.data?.loadout.items).toHaveLength(1);
    expect(result.current.data?.loadout.items[0].reference?.name).toBe('Zpacks Duplex');
    expect(result.current.data?.sourceUrl).toBe('https://www.youtube.com/watch?v=abcdefghijk');
    expect(called('loadouts.eq')).toEqual(expect.arrayContaining([['id', 'l1'], ['is_vip_loadout', true]]));
    await unmount();
  });

  it('kommt mit leerer Eintragsliste zurecht (Einträge sind für Fremde noch nicht lesbar) und ohne Quelle', async () => {
    const { wrapper } = setup();
    setResult('loadouts', { data: [detailRow({ loadout_items: [], source_attribution: null })], error: null });
    const { result, unmount } = await renderHook(() => useVipLoadout('l1'), { wrapper });
    await waitFor(() => expect(result.current.data).not.toBeUndefined());
    expect(result.current.data?.loadout.items).toEqual([]);
    expect(result.current.data?.sourceUrl).toBeNull();
    await unmount();
  });

  it('liefert null, wenn es die Packliste nicht gibt', async () => {
    const { wrapper } = setup();
    setResult('loadouts', { data: [], error: null });
    const { result, unmount } = await renderHook(() => useVipLoadout('fehlt'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
    await unmount();
  });
});

describe('useToggleVipFollow', () => {
  const seed = (client: QueryClient, overrides: Partial<VipProfile> = {}) => client.setQueryData(vipKeys.detail('u1', 'devin-backcountry-exposure'), vipProfile(overrides));
  const profile = (client: QueryClient) => client.getQueryData<VipProfile>(vipKeys.detail('u1', 'devin-backcountry-exposure'));

  it('folgt: schreibt die eigene Zeile', async () => {
    const { client, wrapper } = setup();
    seed(client);
    setResult('vip_follows', { data: null, error: null });
    const { result, unmount } = await renderHook(() => useToggleVipFollow(), { wrapper });
    await act(async () => result.current.mutate({ vip: vipProfile(), follow: true }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(called('vip_follows.insert')[0][0]).toEqual({ follower_id: 'u1', vip_id: 'v1' });
    await unmount();
  });

  it('zeigt den neuen Stand schon während des Speicherns', async () => {
    const { client, wrapper } = setup();
    seed(client, { isFollowing: false, followerCount: 3 });
    // Der Ersatz wird erst beim Schreiben ausgewertet: Dort steht der Zwischenstand schon im Zwischenspeicher.
    let during: VipProfile | undefined;
    setResult('vip_follows', () => {
      during = profile(client);
      return { data: null, error: null };
    });
    const { result, unmount } = await renderHook(() => useToggleVipFollow(), { wrapper });
    await act(async () => result.current.mutate({ vip: vipProfile({ isFollowing: false, followerCount: 3 }), follow: true }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(during).toEqual(expect.objectContaining({ isFollowing: true, followerCount: 4 }));
    expect(called('vip_follows.insert')).toHaveLength(1);
    await unmount();
  });

  it('entfolgt: löscht nur die eigene Zeile', async () => {
    const { client, wrapper } = setup();
    seed(client, { isFollowing: true, followerCount: 4 });
    setResult('vip_follows', { data: null, error: null });
    const { result, unmount } = await renderHook(() => useToggleVipFollow(), { wrapper });
    await act(async () => result.current.mutate({ vip: vipProfile({ isFollowing: true, followerCount: 4 }), follow: false }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(called('vip_follows.delete')).toHaveLength(1);
    expect(called('vip_follows.eq')).toEqual(expect.arrayContaining([['follower_id', 'u1'], ['vip_id', 'v1']]));
    await unmount();
  });

  it('wertet "folgt schon" als Erfolg', async () => {
    const { client, wrapper } = setup();
    seed(client);
    setResult('vip_follows', { data: null, error: { code: '23505', message: 'duplicate' } });
    const { result, unmount } = await renderHook(() => useToggleVipFollow(), { wrapper });
    await act(async () => result.current.mutate({ vip: vipProfile(), follow: true }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    await unmount();
  });

  it('stellt den alten Stand wieder her, wenn das Speichern scheitert', async () => {
    const { client, wrapper } = setup();
    seed(client, { followerCount: 3 });
    setResult('vip_follows', { data: null, error: { code: '42501', message: 'denied' } });
    const { result, unmount } = await renderHook(() => useToggleVipFollow(), { wrapper });
    await act(async () => result.current.mutate({ vip: vipProfile(), follow: true }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(profile(client)).toMatchObject({ isFollowing: false, followerCount: 3 });
    await unmount();
  });
});
