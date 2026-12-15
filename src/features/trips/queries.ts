import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/use-user-id';
import { LOADOUT_ITEM_COLUMNS, mapLoadoutItemRows } from '@/features/loadouts/loadout';
import { supabase } from '@/lib/supabase/client';

import { buildSnapshotRows, snapshotTotalWeight, type SnapshotGear } from './snapshot';
import {
  mapTripGearItemRow,
  mapTripGearItemRows,
  mapTripRow,
  mapTripRows,
  toTripRow,
  TRIP_COLUMNS,
  TRIP_GEAR_ITEM_COLUMNS,
  type Trip,
  type TripGearItem,
  type TripInput,
} from './trip';
import { computeTripDays } from './trip-stats';
import { adjustUsageCounters, chunk } from './usage-counters';

export const tripKeys = {
  all: (userId: string) => ['trips', userId] as const,
  list: (userId: string) => ['trips', userId, 'list'] as const,
  gear: (userId: string, tripId: string) => ['trips', userId, 'gear', tripId] as const,
};

/** PostgREST liefert höchstens 1000 Zeilen pro Anfrage; größere Bestände werden seitenweise geladen. */
const PAGE_SIZE = 1000;

export async function fetchAllTrips(userId: string): Promise<Trip[]> {
  const trips: Trip[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('trips')
      .select(TRIP_COLUMNS)
      .eq('user_id', userId)
      .order('start_date', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = data ?? [];
    trips.push(...mapTripRows(rows));
    if (rows.length < PAGE_SIZE) return trips;
  }
}

export async function fetchTripGear(userId: string, tripId: string): Promise<TripGearItem[]> {
  const { data, error } = await supabase
    .from('trip_gear_items')
    .select(TRIP_GEAR_ITEM_COLUMNS)
    .eq('trip_id', tripId)
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });
  if (error) throw error;
  return mapTripGearItemRows(data ?? []);
}

export function useTrips() {
  const userId = useUserId();
  return useQuery({ queryKey: tripKeys.list(userId), queryFn: () => fetchAllTrips(userId) });
}

/** Eine einzelne Tour aus dem Listen-Cache (die Liste ist ohnehin geladen). */
export function useTrip(id: string | undefined) {
  const { data, ...rest } = useTrips();
  const trip = id ? (data?.find((candidate) => candidate.id === id) ?? null) : null;
  return { ...rest, data: trip };
}

export function useTripGear(tripId: string | undefined) {
  const userId = useUserId();
  return useQuery({
    queryKey: tripKeys.gear(userId, tripId ?? ''),
    queryFn: () => fetchTripGear(userId, tripId as string),
    enabled: Boolean(tripId),
  });
}

function patchList(client: QueryClient, userId: string, update: (trips: Trip[]) => Trip[]) {
  client.setQueryData<Trip[]>(tripKeys.list(userId), (trips) => (trips ? update(trips) : trips));
}

/** Lädt Name, Marke und Gewicht der Inventarteile für den Schnappschuss. */
async function fetchSnapshotGear(userId: string, ids: readonly string[]): Promise<Map<string, SnapshotGear>> {
  const map = new Map<string, SnapshotGear>();
  for (const part of chunk([...new Set(ids)], 100)) {
    const { data, error } = await supabase.from('gear_items').select('id, name, brand, weight_grams').in('id', part).eq('user_id', userId);
    if (error) throw error;
    for (const row of (data ?? []) as { id: string; name: string; brand: string | null; weight_grams: number | null }[]) {
      map.set(row.id, { id: row.id, name: row.name, brand: row.brand ?? null, weightGrams: row.weight_grams ?? null });
    }
  }
  return map;
}

interface CreatedTrip {
  trip: Trip;
  gear: TripGearItem[];
}

/**
 * Legt eine Tour an. Mit Packliste wird deren Inhalt als Schnappschuss übernommen (Name, Marke, Gewicht zum
 * Zeitpunkt der Tour), das Gesamtgewicht gespeichert und die Nutzungszähler der Ausrüstung erhöht.
 * Schlägt der Schnappschuss fehl, wird die Tour wieder entfernt, damit keine halbe Tour zurückbleibt.
 */
export function useCreateTrip() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: TripInput): Promise<CreatedTrip> => {
      const { data, error } = await supabase
        .from('trips')
        .insert({ ...toTripRow(input), user_id: userId })
        .select(TRIP_COLUMNS)
        .single();
      if (error) throw error;
      let trip = mapTripRow(data);
      if (!trip) throw new Error('Unexpected trip row');
      if (!input.loadoutId) return { trip, gear: [] };

      const rollback = async () => {
        await supabase.from('trips').delete().eq('id', (trip as Trip).id).eq('user_id', userId);
      };

      try {
        const { data: itemRows, error: itemsError } = await supabase
          .from('loadout_items')
          .select(LOADOUT_ITEM_COLUMNS)
          .eq('loadout_id', input.loadoutId);
        if (itemsError) throw itemsError;
        const items = mapLoadoutItemRows(itemRows ?? []);
        const gearById = await fetchSnapshotGear(
          userId,
          items.flatMap((item) => (item.gearItemId ? [item.gearItemId] : [])),
        );

        const rows = buildSnapshotRows(items, gearById, trip.id, userId);
        if (rows.length === 0) return { trip, gear: [] };

        const { data: inserted, error: insertError } = await supabase.from('trip_gear_items').insert(rows).select(TRIP_GEAR_ITEM_COLUMNS);
        if (insertError) throw insertError;
        const gear = mapTripGearItemRows(inserted ?? []);

        const totalWeightGrams = snapshotTotalWeight(rows);
        if (totalWeightGrams !== null) {
          const { error: weightError } = await supabase.from('trips').update({ total_weight_grams: totalWeightGrams }).eq('id', trip.id).eq('user_id', userId);
          // Das Gesamtgewicht lässt sich aus den Einträgen jederzeit neu berechnen; ein Fehler hier ist kein Grund abzubrechen.
          if (!weightError) trip = { ...trip, totalWeightGrams };
        }

        await adjustUsageCounters(
          userId,
          gear.flatMap((item) => (item.gearItemId ? [item.gearItemId] : [])),
          1,
          computeTripDays(trip.startDate, trip.endDate),
        );
        return { trip, gear };
      } catch (error) {
        await rollback();
        throw error;
      }
    },
    onSuccess: ({ trip, gear }) => {
      patchList(client, userId, (trips) => [trip, ...trips]);
      client.setQueryData(tripKeys.gear(userId, trip.id), gear);
    },
  });
}

/**
 * Ändert eine Tour. Die Packliste bleibt, wie in der Web-App, nach dem Anlegen unveränderlich (der Schnappschuss
 * gilt weiter). Ändert sich die Dauer, ziehen die Tage-Zähler der genutzten Ausrüstung mit.
 */
export function useUpdateTrip() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ previous, changes }: { previous: Trip; changes: Partial<Omit<TripInput, 'loadoutId'>> }) => {
      const { data, error } = await supabase
        .from('trips')
        .update({ ...toTripRow(changes), updated_at: new Date().toISOString() })
        .eq('id', previous.id)
        .eq('user_id', userId)
        .select(TRIP_COLUMNS)
        .single();
      if (error) throw error;
      const trip = mapTripRow(data);
      if (!trip) throw new Error('Unexpected trip row');

      const daysDelta = computeTripDays(trip.startDate, trip.endDate) - computeTripDays(previous.startDate, previous.endDate);
      if (daysDelta !== 0) {
        const { data: items } = await supabase.from('trip_gear_items').select('gear_item_id, was_used').eq('trip_id', trip.id).eq('user_id', userId);
        const usedIds = ((items ?? []) as { gear_item_id: string | null; was_used: boolean }[]).flatMap((item) =>
          item.was_used && item.gear_item_id ? [item.gear_item_id] : [],
        );
        await adjustUsageCounters(userId, usedIds, 0, daysDelta);
      }
      return trip;
    },
    onSuccess: (trip) => patchList(client, userId, (trips) => trips.map((existing) => (existing.id === trip.id ? trip : existing))),
  });
}

/** Löscht eine Tour samt Schnappschuss (Fremdschlüssel CASCADE) und nimmt die Nutzungszähler wieder zurück. */
export function useDeleteTrip() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (trip: Trip) => {
      const { data: items } = await supabase.from('trip_gear_items').select('gear_item_id, was_used').eq('trip_id', trip.id).eq('user_id', userId);
      const usedIds = ((items ?? []) as { gear_item_id: string | null; was_used: boolean }[]).flatMap((item) =>
        item.was_used && item.gear_item_id ? [item.gear_item_id] : [],
      );

      const { error } = await supabase.from('trips').delete().eq('id', trip.id).eq('user_id', userId);
      if (error) throw error;
      // Erst nach erfolgreichem Löschen zurückrechnen: schlägt das Löschen fehl, bleibt alles wie vorher.
      await adjustUsageCounters(userId, usedIds, -1, -computeTripDays(trip.startDate, trip.endDate));
      return trip.id;
    },
    onSuccess: (id) => {
      patchList(client, userId, (trips) => trips.filter((trip) => trip.id !== id));
      client.removeQueries({ queryKey: tripKeys.gear(userId, id) });
    },
  });
}

/** "Genutzt" umschalten: Die Anzeige ändert sich sofort, bei Fehler geht es zurück. Die Zähler ziehen mit. */
export function useToggleTripGearUsed() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ trip, item, wasUsed }: { trip: Trip; item: TripGearItem; wasUsed: boolean }) => {
      const { data, error } = await supabase
        .from('trip_gear_items')
        .update({ was_used: wasUsed })
        .eq('id', item.id)
        .eq('user_id', userId)
        .select(TRIP_GEAR_ITEM_COLUMNS)
        .single();
      if (error) throw error;
      if (item.gearItemId) {
        const days = computeTripDays(trip.startDate, trip.endDate);
        await adjustUsageCounters(userId, [item.gearItemId], wasUsed ? 1 : -1, wasUsed ? days : -days);
      }
      return mapTripGearItemRow(data);
    },
    onMutate: async ({ trip, item, wasUsed }) => {
      const key = tripKeys.gear(userId, trip.id);
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<TripGearItem[]>(key);
      client.setQueryData<TripGearItem[]>(key, (items) => items?.map((existing) => (existing.id === item.id ? { ...existing, wasUsed } : existing)));
      return { previous, key };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) client.setQueryData(context.key, context.previous);
    },
  });
}
