import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { tripGear, trip } from '@/test/trip-fixtures';

import { fetchAllTrips, tripKeys, useCreateTrip, useDeleteTrip, useToggleTripGearUsed, useUpdateTrip } from '../queries';
import type { Trip, TripGearItem } from '../trip';

jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));

type Result = { data: unknown; error: unknown };
const mockResults: Record<string, Result[]> = {};
const mockCalls: { table: string; method: string; args: unknown[] }[] = [];

jest.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const method of ['select', 'insert', 'update', 'delete', 'in', 'eq', 'order', 'range', 'single']) {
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

function setup(initial: Trip[], gear?: { tripId: string; items: TripGearItem[] }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  clients.push(client);
  client.setQueryData(tripKeys.list('u1'), initial);
  if (gear) client.setQueryData(tripKeys.gear('u1', gear.tripId), gear.items);
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper };
}

const tripRow = (overrides: Record<string, unknown> = {}) => ({
  id: 't1',
  title: 'Kungsleden',
  start_date: '2026-08-10',
  end_date: '2026-08-12',
  loadout_id: 'l1',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...overrides,
});

const loadoutItemRow = (id: string, gearId: string, quantity = 1) => ({
  id,
  loadout_id: 'l1',
  gear_item_id: gearId,
  item_type: 'linked',
  quantity,
  sort_order: 0,
});

const gearRow = (id: string, name: string, weight: number | null) => ({ id, name, brand: null, weight_grams: weight });

afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

beforeEach(() => {
  mockCalls.length = 0;
  for (const key of Object.keys(mockResults)) delete mockResults[key];
});

describe('fetchAllTrips', () => {
  it('lädt Touren seitenweise und überspringt unlesbare Zeilen', async () => {
    mockResults.trips = [{ data: [tripRow(), { kaputt: true }], error: null }];
    const result = await fetchAllTrips('u1');
    expect(result).toHaveLength(1);
    expect(mockCalls.find((call) => call.method === 'range')?.args).toEqual([0, 999]);
    expect(mockCalls.find((call) => call.method === 'eq')?.args).toEqual(['user_id', 'u1']);
  });

  it('wirft Datenbankfehler weiter', async () => {
    mockResults.trips = [{ data: null, error: new Error('boom') }];
    await expect(fetchAllTrips('u1')).rejects.toThrow('boom');
  });
});

describe('useCreateTrip', () => {
  const input = { title: 'Kungsleden', description: null, location: null, startDate: '2026-08-10', endDate: '2026-08-12', activityType: null, loadoutId: 'l1' };

  it('legt die Tour an, übernimmt die Packliste als Schnappschuss und erhöht die Zähler', async () => {
    const { client, wrapper } = setup([]);
    mockResults.trips = [{ data: tripRow(), error: null }, { data: null, error: null }];
    mockResults.loadout_items = [{ data: [loadoutItemRow('i1', 'g1'), loadoutItemRow('i2', 'g2', 2)], error: null }];
    mockResults.trip_gear_items = [
      {
        data: [
          { id: 'tg1', trip_id: 't1', gear_item_id: 'g1', was_used: true, snapshot_name: 'Zelt', snapshot_weight_grams: 850 },
          { id: 'tg2', trip_id: 't1', gear_item_id: 'g2', was_used: true, snapshot_name: 'Jacke', snapshot_weight_grams: 600 },
        ],
        error: null,
      },
    ];
    mockResults.gear_items = [
      { data: [gearRow('g1', 'Zelt', 850), gearRow('g2', 'Jacke', 300)], error: null }, // Schnappschuss
      { data: [{ id: 'g1', used_count: 2, total_days_used: 5 }, { id: 'g2', used_count: 0, total_days_used: 0 }], error: null }, // Zähler lesen
      { data: null, error: null },
      { data: null, error: null },
    ];

    const { result } = await renderHook(() => useCreateTrip(), { wrapper });
    let created: Awaited<ReturnType<typeof result.current.mutateAsync>> | undefined;
    await act(async () => {
      created = await result.current.mutateAsync(input);
    });

    const tripInsert = mockCalls.find((call) => call.table === 'trips' && call.method === 'insert');
    expect(tripInsert?.args[0]).toMatchObject({ title: 'Kungsleden', user_id: 'u1', start_date: '2026-08-10', end_date: '2026-08-12', loadout_id: 'l1' });

    const gearInsert = mockCalls.find((call) => call.table === 'trip_gear_items' && call.method === 'insert');
    expect(gearInsert?.args[0]).toEqual([
      expect.objectContaining({ trip_id: 't1', gear_item_id: 'g1', snapshot_name: 'Zelt', snapshot_weight_grams: 850, was_used: true }),
      // Stückzahl 2: 2 × 300 g
      expect.objectContaining({ trip_id: 't1', gear_item_id: 'g2', snapshot_name: 'Jacke', snapshot_weight_grams: 600, was_used: true }),
    ]);

    expect(mockCalls.find((call) => call.table === 'trips' && call.method === 'update')?.args[0]).toEqual({ total_weight_grams: 1450 });
    // 3 Tage (10. bis 12. August): +1 Tour, +3 Tage
    const counterUpdates = mockCalls.filter((call) => call.table === 'gear_items' && call.method === 'update').map((call) => call.args[0]);
    expect(counterUpdates).toEqual([
      { used_count: 3, total_days_used: 8 },
      { used_count: 1, total_days_used: 3 },
    ]);

    expect(created?.trip.totalWeightGrams).toBe(1450);
    expect(client.getQueryData<Trip[]>(tripKeys.list('u1'))?.[0]).toMatchObject({ id: 't1', totalWeightGrams: 1450 });
    expect(client.getQueryData<TripGearItem[]>(tripKeys.gear('u1', 't1'))).toHaveLength(2);
  });

  it('legt ohne Packliste nur die Tour an', async () => {
    const { client, wrapper } = setup([]);
    mockResults.trips = [{ data: tripRow({ loadout_id: null }), error: null }];
    const { result } = await renderHook(() => useCreateTrip(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ ...input, loadoutId: null });
    });
    expect(mockCalls.map((call) => call.table)).toEqual(['trips', 'trips', 'trips']);
    expect(client.getQueryData<TripGearItem[]>(tripKeys.gear('u1', 't1'))).toEqual([]);
  });

  it('entfernt die Tour wieder, wenn der Schnappschuss nicht gespeichert werden kann', async () => {
    const { client, wrapper } = setup([]);
    mockResults.trips = [{ data: tripRow(), error: null }, { data: null, error: null }];
    mockResults.loadout_items = [{ data: [loadoutItemRow('i1', 'g1')], error: null }];
    mockResults.gear_items = [{ data: [gearRow('g1', 'Zelt', 850)], error: null }];
    mockResults.trip_gear_items = [{ data: null, error: new Error('rls') }];

    const { result } = await renderHook(() => useCreateTrip(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(input)).rejects.toThrow('rls');
    });

    expect(mockCalls.some((call) => call.table === 'trips' && call.method === 'delete')).toBe(true);
    // Keine Zähler verändert, kein Eintrag im Cache.
    expect(mockCalls.some((call) => call.table === 'gear_items' && call.method === 'update')).toBe(false);
    expect(client.getQueryData<Trip[]>(tripKeys.list('u1'))).toEqual([]);
  });

  it('lässt eine leere Packliste ohne Schnappschuss zu', async () => {
    const { wrapper } = setup([]);
    mockResults.trips = [{ data: tripRow(), error: null }];
    mockResults.loadout_items = [{ data: [], error: null }];
    const { result } = await renderHook(() => useCreateTrip(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(input);
    });
    expect(mockCalls.some((call) => call.table === 'trip_gear_items')).toBe(false);
  });
});

describe('useUpdateTrip', () => {
  it('schreibt die Änderungen und zieht bei längerer Dauer die Tage-Zähler der genutzten Teile nach', async () => {
    const previous = trip({ start_date: '2026-08-10', end_date: null });
    const { client, wrapper } = setup([previous]);
    mockResults.trips = [{ data: tripRow({ end_date: '2026-08-12', title: 'Neu' }), error: null }];
    mockResults.trip_gear_items = [
      {
        data: [
          { gear_item_id: 'g1', was_used: true },
          { gear_item_id: 'g2', was_used: false },
          { gear_item_id: null, was_used: true },
        ],
        error: null,
      },
    ];
    mockResults.gear_items = [{ data: [{ id: 'g1', used_count: 1, total_days_used: 1 }], error: null }, { data: null, error: null }];

    const { result } = await renderHook(() => useUpdateTrip(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ previous, changes: { title: 'Neu', endDate: '2026-08-12' } });
    });

    expect(mockCalls.find((call) => call.table === 'trips' && call.method === 'update')?.args[0]).toMatchObject({ title: 'Neu', end_date: '2026-08-12' });
    // vorher 1 Tag, jetzt 3: +2 Tage nur für g1 (genutzt und im Inventar), Tour-Zähler unverändert
    expect(mockCalls.find((call) => call.table === 'gear_items' && call.method === 'update')?.args[0]).toEqual({ used_count: 1, total_days_used: 3 });
    expect(client.getQueryData<Trip[]>(tripKeys.list('u1'))?.[0].title).toBe('Neu');
  });

  it('lässt die Zähler in Ruhe, wenn sich die Dauer nicht ändert', async () => {
    const previous = trip({ start_date: '2026-08-10', end_date: null });
    const { wrapper } = setup([previous]);
    mockResults.trips = [{ data: tripRow({ end_date: null, title: 'Neu' }), error: null }];
    const { result } = await renderHook(() => useUpdateTrip(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ previous, changes: { title: 'Neu' } });
    });
    expect(mockCalls.some((call) => call.table === 'gear_items' || call.table === 'trip_gear_items')).toBe(false);
  });
});

describe('useDeleteTrip', () => {
  const existing = trip({ id: 't1', start_date: '2026-08-10', end_date: '2026-08-12' });

  it('löscht die Tour und nimmt die Zähler der genutzten Teile zurück', async () => {
    const { client, wrapper } = setup([existing, trip({ id: 't2' })], { tripId: 't1', items: [tripGear()] });
    mockResults.trip_gear_items = [{ data: [{ gear_item_id: 'g1', was_used: true }, { gear_item_id: 'g2', was_used: false }], error: null }];
    mockResults.trips = [{ data: null, error: null }];
    mockResults.gear_items = [{ data: [{ id: 'g1', used_count: 4, total_days_used: 10 }], error: null }, { data: null, error: null }];

    const { result } = await renderHook(() => useDeleteTrip(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(existing);
    });

    expect(mockCalls.find((call) => call.table === 'gear_items' && call.method === 'update')?.args[0]).toEqual({ used_count: 3, total_days_used: 7 });
    expect(client.getQueryData<Trip[]>(tripKeys.list('u1'))?.map((t) => t.id)).toEqual(['t2']);
    expect(client.getQueryData(tripKeys.gear('u1', 't1'))).toBeUndefined();
  });

  it('lässt die Zähler unverändert, wenn das Löschen fehlschlägt', async () => {
    const { client, wrapper } = setup([existing]);
    mockResults.trip_gear_items = [{ data: [{ gear_item_id: 'g1', was_used: true }], error: null }];
    mockResults.trips = [{ data: null, error: new Error('offline') }];

    const { result } = await renderHook(() => useDeleteTrip(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync(existing)).rejects.toThrow('offline');
    });

    expect(mockCalls.some((call) => call.table === 'gear_items')).toBe(false);
    expect(client.getQueryData<Trip[]>(tripKeys.list('u1'))).toHaveLength(1);
  });
});

describe('useToggleTripGearUsed', () => {
  const existing = trip({ id: 't1', start_date: '2026-08-10', end_date: '2026-08-12' });
  const item = tripGear({ id: 'tg1', gear_item_id: 'g1', was_used: true });
  const updatedRow = (wasUsed: boolean) => ({ id: 'tg1', trip_id: 't1', gear_item_id: 'g1', was_used: wasUsed, snapshot_name: 'Zelt', snapshot_weight_grams: 850 });

  it('schaltet sofort um und zieht die Zähler um Tour und Tage zurück', async () => {
    const { client, wrapper } = setup([existing], { tripId: 't1', items: [item] });
    mockResults.trip_gear_items = [{ data: updatedRow(false), error: null }];
    mockResults.gear_items = [{ data: [{ id: 'g1', used_count: 3, total_days_used: 9 }], error: null }, { data: null, error: null }];

    const { result } = await renderHook(() => useToggleTripGearUsed(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ trip: existing, item, wasUsed: false });
    });

    expect(mockCalls.find((call) => call.table === 'trip_gear_items' && call.method === 'update')?.args[0]).toEqual({ was_used: false });
    expect(mockCalls.find((call) => call.table === 'gear_items' && call.method === 'update')?.args[0]).toEqual({ used_count: 2, total_days_used: 6 });
    expect(client.getQueryData<TripGearItem[]>(tripKeys.gear('u1', 't1'))?.[0].wasUsed).toBe(false);
  });

  it('erhöht die Zähler beim erneuten Markieren als genutzt', async () => {
    const unused = tripGear({ id: 'tg1', gear_item_id: 'g1', was_used: false });
    const { wrapper } = setup([existing], { tripId: 't1', items: [unused] });
    mockResults.trip_gear_items = [{ data: updatedRow(true), error: null }];
    mockResults.gear_items = [{ data: [{ id: 'g1', used_count: 0, total_days_used: 0 }], error: null }, { data: null, error: null }];

    const { result } = await renderHook(() => useToggleTripGearUsed(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ trip: existing, item: unused, wasUsed: true });
    });
    expect(mockCalls.find((call) => call.table === 'gear_items' && call.method === 'update')?.args[0]).toEqual({ used_count: 1, total_days_used: 3 });
  });

  it('rollt bei einem Fehler auf den alten Stand zurück und fasst die Zähler nicht an', async () => {
    const { client, wrapper } = setup([existing], { tripId: 't1', items: [item] });
    mockResults.trip_gear_items = [{ data: null, error: new Error('offline') }];

    const { result } = await renderHook(() => useToggleTripGearUsed(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ trip: existing, item, wasUsed: false })).rejects.toThrow('offline');
    });

    expect(client.getQueryData<TripGearItem[]>(tripKeys.gear('u1', 't1'))?.[0].wasUsed).toBe(true);
    expect(mockCalls.some((call) => call.table === 'gear_items')).toBe(false);
  });

  it('lässt die Zähler bei Referenzeinträgen ohne Inventarteil aus', async () => {
    const reference = tripGear({ id: 'tg9', gear_item_id: null });
    const { wrapper } = setup([existing], { tripId: 't1', items: [reference] });
    mockResults.trip_gear_items = [{ data: { ...updatedRow(false), id: 'tg9', gear_item_id: null }, error: null }];

    const { result } = await renderHook(() => useToggleTripGearUsed(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ trip: existing, item: reference, wasUsed: false });
    });
    expect(mockCalls.some((call) => call.table === 'gear_items')).toBe(false);
  });
});
