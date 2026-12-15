import { z } from 'zod';

export const SEASONS = ['spring', 'summer', 'fall', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

export type LoadoutItemKind = 'linked' | 'reference';

/** Angaben eines Referenzeintrags (Teil ohne Inventar-Verknüpfung, z. B. aus einer VIP-Packliste). */
export interface ReferenceDetails {
  name: string;
  brand: string | null;
  weightGrams: number | null;
  category: string | null;
  imageUrl: string | null;
  notes: string | null;
  productTypeId: string | null;
}

/** Ein Eintrag einer Packliste (Tabelle `loadout_items`). */
export interface LoadoutItem {
  id: string;
  loadoutId: string;
  /** Verknüpftes Inventarteil; bei Referenzeinträgen null. */
  gearItemId: string | null;
  kind: LoadoutItemKind;
  quantity: number;
  isWorn: boolean;
  isConsumable: boolean;
  isLuxury: boolean;
  sortOrder: number;
  reference: ReferenceDetails | null;
}

export interface Loadout {
  id: string;
  name: string;
  description: string | null;
  /** "YYYY-MM-DD" oder null. */
  tripDate: string | null;
  activityTypes: string[];
  seasons: Season[];
  /** Cloudflare-Bild-ID des Titelbilds (`generated_images.cf_image_id`). */
  heroImageCfId: string | null;
  isVip: boolean;
  createdAt: string;
  updatedAt: string;
  items: LoadoutItem[];
}

const ITEM_COLUMNS = [
  'id',
  'loadout_id',
  'gear_item_id',
  'item_type',
  'quantity',
  'is_worn',
  'is_consumable',
  'is_luxury',
  'sort_order',
  'ref_name',
  'ref_brand',
  'ref_weight_g',
  'ref_category',
  'ref_image_url',
  'ref_notes',
  'ref_product_type_id',
].join(', ');

/** Spalten von `loadout_items`, die die App liest. */
export const LOADOUT_ITEM_COLUMNS = ITEM_COLUMNS;

/**
 * Packliste samt Einträgen und Titelbild in einer Anfrage. `generated_images` ist für den
 * Besitzer lesbar (RLS über `loadouts.user_id`); der Fremdschlüssel macht die Einbettung zum Objekt.
 */
export const LOADOUT_SELECT = [
  'id',
  'name',
  'description',
  'trip_date',
  'activity_types',
  'seasons',
  'is_vip_loadout',
  'created_at',
  'updated_at',
  'hero:generated_images!loadouts_hero_image_id_fkey(cf_image_id)',
  `loadout_items(${ITEM_COLUMNS})`,
].join(', ');

const text = z.string().nullish().transform((value) => value ?? null);
const num = z.number().nullish().transform((value) => value ?? null);

const itemSchema = z.object({
  id: z.string(),
  loadout_id: z.string(),
  gear_item_id: text,
  item_type: z.enum(['linked', 'reference']).catch('linked'),
  quantity: z.number().int().min(1).catch(1),
  is_worn: z.boolean().catch(false),
  is_consumable: z.boolean().catch(false),
  is_luxury: z.boolean().catch(false),
  sort_order: z.number().catch(0),
  ref_name: text,
  ref_brand: text,
  ref_weight_g: num,
  ref_category: text,
  ref_image_url: text,
  ref_notes: text,
  ref_product_type_id: text,
});

const heroSchema = z.object({ cf_image_id: text });

const loadoutSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: text,
  trip_date: text,
  activity_types: z.array(z.string()).nullish().catch(null),
  seasons: z.array(z.string()).nullish().catch(null),
  is_vip_loadout: z.boolean().nullish().catch(false),
  created_at: z.string().catch(''),
  updated_at: z.string().catch(''),
  // PostgREST liefert eine n-zu-1-Einbettung als Objekt; ein Array wird vorsichtshalber ebenfalls verstanden.
  hero: z.union([heroSchema, z.array(heroSchema)]).nullish().catch(null),
  loadout_items: z.array(z.unknown()).nullish().catch(null),
});

export function mapLoadoutItemRow(row: unknown): LoadoutItem | null {
  const parsed = itemSchema.safeParse(row);
  if (!parsed.success) return null;
  const r = parsed.data;
  // Ein "linked"-Eintrag ohne Teil und ein "reference"-Eintrag ohne Namen widersprechen der Datenbankregel
  // (loadout_items_type_check) und sind nicht darstellbar.
  if (r.item_type === 'linked' && !r.gear_item_id) return null;
  if (r.item_type === 'reference' && !r.ref_name) return null;
  return {
    id: r.id,
    loadoutId: r.loadout_id,
    gearItemId: r.gear_item_id,
    kind: r.item_type,
    quantity: r.quantity,
    isWorn: r.is_worn,
    isConsumable: r.is_consumable,
    isLuxury: r.is_luxury,
    sortOrder: r.sort_order,
    reference:
      r.item_type === 'reference'
        ? {
            name: r.ref_name as string,
            brand: r.ref_brand,
            weightGrams: r.ref_weight_g,
            category: r.ref_category,
            imageUrl: r.ref_image_url,
            notes: r.ref_notes,
            productTypeId: r.ref_product_type_id,
          }
        : null,
  };
}

export function mapLoadoutItemRows(rows: unknown[]): LoadoutItem[] {
  return rows.flatMap((row) => {
    const item = mapLoadoutItemRow(row);
    return item ? [item] : [];
  });
}

function isSeason(value: string): value is Season {
  return (SEASONS as readonly string[]).includes(value);
}

/** Wandelt eine Datenbankzeile samt eingebetteten Einträgen in eine Packliste. Unbrauchbare Zeilen ergeben null. */
export function mapLoadoutRow(row: unknown): Loadout | null {
  const parsed = loadoutSchema.safeParse(row);
  if (!parsed.success) return null;
  const r = parsed.data;
  const hero = Array.isArray(r.hero) ? r.hero[0] : r.hero;
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    tripDate: r.trip_date,
    activityTypes: r.activity_types ?? [],
    seasons: (r.seasons ?? []).filter(isSeason),
    heroImageCfId: hero?.cf_image_id ?? null,
    isVip: r.is_vip_loadout ?? false,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    items: mapLoadoutItemRows(r.loadout_items ?? []).sort((a, b) => a.sortOrder - b.sortOrder),
  };
}

export function mapLoadoutRows(rows: unknown[]): Loadout[] {
  return rows.flatMap((row) => {
    const loadout = mapLoadoutRow(row);
    return loadout ? [loadout] : [];
  });
}

/** Werte, die beim Anlegen oder Ändern einer Packliste geschrieben werden. */
export interface LoadoutInput {
  name: string;
  description: string | null;
  tripDate: string | null;
  activityTypes: string[];
  seasons: Season[];
}

/** Spaltennamen für INSERT/UPDATE. Nur gesetzte Felder werden geschrieben. */
export function toLoadoutRow(input: Partial<LoadoutInput>): Record<string, unknown> {
  const map: Record<keyof LoadoutInput, string> = {
    name: 'name',
    description: 'description',
    tripDate: 'trip_date',
    activityTypes: 'activity_types',
    seasons: 'seasons',
  };
  const row: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(map)) {
    const value = input[key as keyof LoadoutInput];
    if (value !== undefined) row[column] = value;
  }
  return row;
}

/** Änderbare Eigenschaften eines Eintrags. */
export interface LoadoutItemChanges {
  quantity?: number;
  isWorn?: boolean;
  isConsumable?: boolean;
  isLuxury?: boolean;
}

export function toLoadoutItemRow(changes: LoadoutItemChanges): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (changes.quantity !== undefined) row.quantity = changes.quantity;
  if (changes.isWorn !== undefined) row.is_worn = changes.isWorn;
  if (changes.isConsumable !== undefined) row.is_consumable = changes.isConsumable;
  if (changes.isLuxury !== undefined) row.is_luxury = changes.isLuxury;
  return row;
}

export function loadoutToInput(loadout: Loadout): LoadoutInput {
  return {
    name: loadout.name,
    description: loadout.description,
    tripDate: loadout.tripDate,
    activityTypes: loadout.activityTypes,
    seasons: loadout.seasons,
  };
}
