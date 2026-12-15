import { mapLoadoutItemRow, mapLoadoutRow, type Loadout, type LoadoutItem } from '@/features/loadouts/loadout';

/** Eintrag mit Inventar-Verknüpfung; `overrides` nutzt die Spaltennamen der Datenbank. */
export function loadoutItem(overrides: Record<string, unknown> = {}): LoadoutItem {
  const item = mapLoadoutItemRow({
    id: 'i1',
    loadout_id: 'l1',
    gear_item_id: 'g1',
    item_type: 'linked',
    quantity: 1,
    is_worn: false,
    is_consumable: false,
    is_luxury: false,
    sort_order: 0,
    ...overrides,
  });
  if (!item) throw new Error('fixture invalid');
  return item;
}

export function referenceItem(overrides: Record<string, unknown> = {}): LoadoutItem {
  return loadoutItem({ id: 'r1', gear_item_id: null, item_type: 'reference', ref_name: 'Daunenjacke', ref_weight_g: 300, ...overrides });
}

export function loadout(overrides: Record<string, unknown> = {}, items: LoadoutItem[] = []): Loadout {
  const result = mapLoadoutRow({
    id: 'l1',
    name: 'Alpen im August',
    description: null,
    trip_date: null,
    activity_types: [],
    seasons: [],
    is_vip_loadout: false,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    hero: null,
    loadout_items: [],
    ...overrides,
  });
  if (!result) throw new Error('fixture invalid');
  return { ...result, items };
}
