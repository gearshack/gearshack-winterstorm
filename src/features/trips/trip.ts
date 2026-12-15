import { z } from 'zod';

/** Eine Tour (Tabelle `trips`). */
export interface Trip {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  /** "YYYY-MM-DD". */
  startDate: string;
  /** "YYYY-MM-DD" oder null (eintägig). */
  endDate: string | null;
  /** Slug aus `activity_types`; pro Tour nur eine Aktivität. */
  activityType: string | null;
  /** Packliste, aus der die Ausrüstung übernommen wurde; null, wenn sie gelöscht wurde oder keine gewählt war. */
  loadoutId: string | null;
  /** Gewicht der übernommenen Ausrüstung bei Anlage, in Gramm. */
  totalWeightGrams: number | null;
  createdAt: string;
  updatedAt: string;
}

/** Ein Ausrüstungseintrag einer Tour (Tabelle `trip_gear_items`): Schnappschuss, unabhängig von späteren Änderungen am Inventar. */
export interface TripGearItem {
  id: string;
  tripId: string;
  /** Verweis auf das Inventarteil; null bei Referenzeinträgen und gelöschten Teilen. */
  gearItemId: string | null;
  wasUsed: boolean;
  notes: string | null;
  name: string;
  brand: string | null;
  weightGrams: number | null;
  createdAt: string;
}

export const TRIP_COLUMNS = [
  'id',
  'title',
  'description',
  'location',
  'start_date',
  'end_date',
  'activity_type',
  'loadout_id',
  'total_weight_grams',
  'created_at',
  'updated_at',
].join(', ');

export const TRIP_GEAR_ITEM_COLUMNS = [
  'id',
  'trip_id',
  'gear_item_id',
  'was_used',
  'notes',
  'snapshot_name',
  'snapshot_brand',
  'snapshot_weight_grams',
  'created_at',
].join(', ');

const text = z.string().nullish().transform((value) => value ?? null);
const num = z.number().nullish().transform((value) => value ?? null);
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}/);

const tripSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: text,
  location: text,
  start_date: dateOnly,
  end_date: dateOnly.nullish().transform((value) => value ?? null),
  activity_type: text,
  loadout_id: text,
  total_weight_grams: num,
  created_at: z.string().catch(''),
  updated_at: z.string().catch(''),
});

const gearItemSchema = z.object({
  id: z.string(),
  trip_id: z.string(),
  gear_item_id: text,
  was_used: z.boolean().catch(true),
  notes: text,
  snapshot_name: z.string(),
  snapshot_brand: text,
  snapshot_weight_grams: num,
  created_at: z.string().catch(''),
});

/** Wandelt eine Datenbankzeile in eine Tour. Unbrauchbare Zeilen ergeben null. */
export function mapTripRow(row: unknown): Trip | null {
  const parsed = tripSchema.safeParse(row);
  if (!parsed.success) return null;
  const r = parsed.data;
  return {
    id: r.id,
    title: r.title,
    description: r.description,
    location: r.location,
    startDate: r.start_date.slice(0, 10),
    endDate: r.end_date ? r.end_date.slice(0, 10) : null,
    activityType: r.activity_type,
    loadoutId: r.loadout_id,
    totalWeightGrams: r.total_weight_grams,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function mapTripRows(rows: unknown[]): Trip[] {
  return rows.flatMap((row) => {
    const trip = mapTripRow(row);
    return trip ? [trip] : [];
  });
}

export function mapTripGearItemRow(row: unknown): TripGearItem | null {
  const parsed = gearItemSchema.safeParse(row);
  if (!parsed.success) return null;
  const r = parsed.data;
  return {
    id: r.id,
    tripId: r.trip_id,
    gearItemId: r.gear_item_id,
    wasUsed: r.was_used,
    notes: r.notes,
    name: r.snapshot_name,
    brand: r.snapshot_brand,
    weightGrams: r.snapshot_weight_grams,
    createdAt: r.created_at,
  };
}

export function mapTripGearItemRows(rows: unknown[]): TripGearItem[] {
  return rows.flatMap((row) => {
    const item = mapTripGearItemRow(row);
    return item ? [item] : [];
  });
}

/** Werte, die beim Anlegen oder Ändern einer Tour geschrieben werden. */
export interface TripInput {
  title: string;
  description: string | null;
  location: string | null;
  startDate: string;
  endDate: string | null;
  activityType: string | null;
  loadoutId: string | null;
}

/** Spaltennamen für INSERT/UPDATE. Nur gesetzte Felder werden geschrieben. */
export function toTripRow(input: Partial<TripInput>): Record<string, unknown> {
  const map: Record<keyof TripInput, string> = {
    title: 'title',
    description: 'description',
    location: 'location',
    startDate: 'start_date',
    endDate: 'end_date',
    activityType: 'activity_type',
    loadoutId: 'loadout_id',
  };
  const row: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(map)) {
    const value = input[key as keyof TripInput];
    if (value !== undefined) row[column] = value;
  }
  return row;
}
