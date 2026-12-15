import { mapTripGearItemRow, mapTripRow, type Trip, type TripGearItem } from '@/features/trips/trip';
import { toDateOnly } from '@/lib/format';

/** Datum relativ zu heute ("YYYY-MM-DD"), damit Tests unabhängig vom Tag stabil bleiben. */
export function daysFromToday(offset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return toDateOnly(date);
}

/** Tour; `overrides` nutzt die Spaltennamen der Datenbank. */
export function trip(overrides: Record<string, unknown> = {}): Trip {
  const result = mapTripRow({
    id: 't1',
    title: 'Kungsleden im August',
    description: null,
    location: null,
    start_date: '2026-08-10',
    end_date: null,
    activity_type: null,
    loadout_id: null,
    total_weight_grams: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  });
  if (!result) throw new Error('fixture invalid');
  return result;
}

/** Ausrüstungseintrag einer Tour; `overrides` nutzt die Spaltennamen der Datenbank. */
export function tripGear(overrides: Record<string, unknown> = {}): TripGearItem {
  const result = mapTripGearItemRow({
    id: 'tg1',
    trip_id: 't1',
    gear_item_id: 'g1',
    was_used: true,
    notes: null,
    snapshot_name: 'Zelt',
    snapshot_brand: null,
    snapshot_weight_grams: 850,
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  });
  if (!result) throw new Error('fixture invalid');
  return result;
}
