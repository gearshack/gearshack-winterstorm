import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { loadout, loadoutItem } from '@/test/loadout-fixtures';

import {
  fetchAllLoadouts,
  loadoutKeys,
  useAddLoadoutItems,
  useDeleteLoadout,
  useDuplicateLoadout,
  useUpdateLoadoutItem,
} from '../queries';
import type { Loadout } from '../loadout';

jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));

type Result = { data: unknown; error: unknown };
const mockResults: Record<string, Result[]> = {};
const mockCalls: { table: string; method: string; args: unknown[] }[] = [];

jest.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const method of ['select', 'insert', 'update', 'delete', 'eq', 'order', 'range', 'single']) {
        chain[method] = (...args: unknown[]) => {
          mockCalls.push({ table, method, args });
          return chain;
        };
      }
      // Warten auf die Kette liefert das nächste vorbereitete Ergebnis dieser Tabelle.
      chain.then = (resolve: (value: Result) => unknown) => resolve(mockResults[table]?.shift() ?? { data: null, error: null });
      return chain;
    },
  },
}));

const clients: QueryClient[] = [];

function setup(initial: Loadout[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  clients.push(client);
  client.setQueryData(loadoutKeys.list('u1'), initial);
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper };
}

const itemRow = (id: string, gearId: string, sort: number) => ({
  id,
  loadout_id: 'l1',
  gear_item_id: gearId,
  item_type: 'linked',
  quantity: 1,
  sort_order: sort,
});

afterEach(() => {
  // Aufräumen, damit die Zwischenspeicher keine Timer offen halten.
  for (const client of clients.splice(0)) client.clear();
});

beforeEach(() => {
  mockCalls.length = 0;
  for (const key of Object.keys(mockResults)) delete mockResults[key];
});

describe('fetchAllLoadouts', () => {
  it('lädt Packlisten mit Einträgen und überspringt unlesbare Zeilen', async () => {
    mockResults.loadouts = [{ data: [{ id: 'l1', name: 'Alpen', loadout_items: [itemRow('i1', 'g1', 0)] }, { kaputt: true }], error: null }];
    const result = await fetchAllLoadouts('u1');
    expect(result).toHaveLength(1);
    expect(result[0].items).toHaveLength(1);
    expect(mockCalls.find((call) => call.method === 'range')?.args).toEqual([0, 999]);
  });

  it('wirft Datenbankfehler weiter', async () => {
    mockResults.loadouts = [{ data: null, error: new Error('boom') }];
    await expect(fetchAllLoadouts('u1')).rejects.toThrow('boom');
  });
});

describe('useAddLoadoutItems', () => {
  it('fügt nur neue Teile ein, hängt sie hinten an und aktualisiert den Cache', async () => {
    const existing = loadout({}, [loadoutItem({ id: 'i1', gear_item_id: 'g1', sort_order: 4 })]);
    const { client, wrapper } = setup([existing]);
    mockResults.loadout_items = [{ data: [itemRow('i2', 'g2', 5), itemRow('i3', 'g3', 6)], error: null }];

    const { result } = await renderHook(() => useAddLoadoutItems(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ loadout: existing, gearItemIds: ['g1', 'g2', 'g3', 'g2'] });
    });

    const insert = mockCalls.find((call) => call.method === 'insert');
    expect(insert?.args[0]).toEqual([
      { loadout_id: 'l1', gear_item_id: 'g2', item_type: 'linked', quantity: 1, sort_order: 5 },
      { loadout_id: 'l1', gear_item_id: 'g3', item_type: 'linked', quantity: 1, sort_order: 6 },
    ]);
    const cached = client.getQueryData<Loadout[]>(loadoutKeys.list('u1'));
    expect(cached?.[0].items.map((item) => item.id)).toEqual(['i1', 'i2', 'i3']);
  });

  it('ruft die Datenbank nicht auf, wenn schon alles enthalten ist', async () => {
    const existing = loadout({}, [loadoutItem({ id: 'i1', gear_item_id: 'g1' })]);
    const { wrapper } = setup([existing]);
    const { result } = await renderHook(() => useAddLoadoutItems(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ loadout: existing, gearItemIds: ['g1'] });
    });
    expect(mockCalls).toHaveLength(0);
  });
});

describe('useUpdateLoadoutItem', () => {
  it('ändert den Cache sofort', async () => {
    const existing = loadout({}, [loadoutItem({ id: 'i1', gear_item_id: 'g1' })]);
    const { client, wrapper } = setup([existing]);
    mockResults.loadout_items = [{ data: null, error: null }];

    const { result } = await renderHook(() => useUpdateLoadoutItem(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ item: existing.items[0], changes: { isWorn: true, quantity: 3 } });
    });

    const update = mockCalls.find((call) => call.method === 'update');
    expect(update?.args[0]).toEqual({ is_worn: true, quantity: 3 });
    expect(client.getQueryData<Loadout[]>(loadoutKeys.list('u1'))?.[0].items[0]).toMatchObject({ isWorn: true, quantity: 3 });
  });

  it('rollt bei einem Fehler auf den alten Stand zurück', async () => {
    const existing = loadout({}, [loadoutItem({ id: 'i1', gear_item_id: 'g1' })]);
    const { client, wrapper } = setup([existing]);
    mockResults.loadout_items = [{ data: null, error: new Error('offline') }];

    const { result } = await renderHook(() => useUpdateLoadoutItem(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ item: existing.items[0], changes: { isWorn: true } })).rejects.toThrow('offline');
    });
    expect(client.getQueryData<Loadout[]>(loadoutKeys.list('u1'))?.[0].items[0].isWorn).toBe(false);
  });
});

describe('useDeleteLoadout', () => {
  it('entfernt die Packliste aus dem Cache', async () => {
    const { client, wrapper } = setup([loadout({ id: 'l1' }), loadout({ id: 'l2' })]);
    mockResults.loadouts = [{ data: null, error: null }];
    const { result } = await renderHook(() => useDeleteLoadout(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync('l1');
    });
    expect(client.getQueryData<Loadout[]>(loadoutKeys.list('u1'))?.map((l) => l.id)).toEqual(['l2']);
  });
});

describe('useDuplicateLoadout', () => {
  const source = loadout({ id: 'l1', name: 'Alpen', activity_types: ['hiking'], seasons: ['summer'] }, [
    loadoutItem({ id: 'i1', gear_item_id: 'g1', quantity: 2, is_worn: true }),
  ]);

  it('kopiert die Packliste samt Einträgen', async () => {
    const { client, wrapper } = setup([source]);
    mockResults.loadouts = [
      { data: { id: 'neu' }, error: null },
      { data: { id: 'neu', name: 'Alpen (copy)', loadout_items: [{ ...itemRow('n1', 'g1', 0), quantity: 2, is_worn: true }] }, error: null },
    ];
    mockResults.loadout_items = [{ data: null, error: null }];

    const { result } = await renderHook(() => useDuplicateLoadout(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ source, name: 'Alpen (copy)' });
    });

    const inserts = mockCalls.filter((call) => call.method === 'insert');
    expect(inserts[0].args[0]).toMatchObject({ name: 'Alpen (copy)', user_id: 'u1', activity_types: ['hiking'], seasons: ['summer'] });
    expect(inserts[1].args[0]).toEqual([
      expect.objectContaining({ loadout_id: 'neu', gear_item_id: 'g1', quantity: 2, is_worn: true, item_type: 'linked', sort_order: 0 }),
    ]);
    expect(client.getQueryData<Loadout[]>(loadoutKeys.list('u1'))?.map((l) => l.id)).toEqual(['neu', 'l1']);
  });

  it('entfernt die leere Kopie wieder, wenn die Einträge nicht kopiert werden können', async () => {
    const { client, wrapper } = setup([source]);
    mockResults.loadouts = [
      { data: { id: 'neu' }, error: null },
      { data: null, error: null }, // delete
    ];
    mockResults.loadout_items = [{ data: null, error: new Error('rls') }];

    const { result } = await renderHook(() => useDuplicateLoadout(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ source, name: 'Kopie' })).rejects.toThrow('rls');
    });

    expect(mockCalls.some((call) => call.table === 'loadouts' && call.method === 'delete')).toBe(true);
    expect(client.getQueryData<Loadout[]>(loadoutKeys.list('u1'))?.map((l) => l.id)).toEqual(['l1']);
  });
});
