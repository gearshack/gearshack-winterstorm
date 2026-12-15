import { mapLoadoutItemRow, mapLoadoutRow, mapLoadoutRows, toLoadoutItemRow, toLoadoutRow } from '../loadout';

const itemRow = {
  id: 'i1',
  loadout_id: 'l1',
  gear_item_id: 'g1',
  item_type: 'linked',
  quantity: 2,
  is_worn: true,
  is_consumable: false,
  is_luxury: false,
  sort_order: 3,
};

describe('mapLoadoutItemRow', () => {
  it('liest einen verknüpften Eintrag', () => {
    expect(mapLoadoutItemRow(itemRow)).toEqual({
      id: 'i1',
      loadoutId: 'l1',
      gearItemId: 'g1',
      kind: 'linked',
      quantity: 2,
      isWorn: true,
      isConsumable: false,
      isLuxury: false,
      sortOrder: 3,
      reference: null,
    });
  });

  it('liest einen Referenzeintrag mit eigenen Angaben', () => {
    const item = mapLoadoutItemRow({
      ...itemRow,
      gear_item_id: null,
      item_type: 'reference',
      ref_name: 'Daunenjacke',
      ref_brand: 'Rab',
      ref_weight_g: 300,
      ref_product_type_id: 'pt1',
    });
    expect(item?.kind).toBe('reference');
    expect(item?.gearItemId).toBeNull();
    expect(item?.reference).toMatchObject({ name: 'Daunenjacke', brand: 'Rab', weightGrams: 300, productTypeId: 'pt1' });
  });

  it('verwirft Einträge, die gegen die Datenbankregel verstoßen', () => {
    expect(mapLoadoutItemRow({ ...itemRow, gear_item_id: null })).toBeNull();
    expect(mapLoadoutItemRow({ ...itemRow, gear_item_id: null, item_type: 'reference', ref_name: null })).toBeNull();
    expect(mapLoadoutItemRow({ kaputt: true })).toBeNull();
  });

  it('setzt eine ungültige Stückzahl auf 1', () => {
    expect(mapLoadoutItemRow({ ...itemRow, quantity: 0 })?.quantity).toBe(1);
  });
});

describe('mapLoadoutRow', () => {
  const row = {
    id: 'l1',
    name: 'Alpen',
    description: 'Hüttentour',
    trip_date: '2026-08-01',
    activity_types: ['hiking', 'camping'],
    seasons: ['summer', 'monsoon'],
    is_vip_loadout: false,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    hero: { cf_image_id: 'cf-1' },
    loadout_items: [
      { ...itemRow, id: 'b', sort_order: 2 },
      { ...itemRow, id: 'a', sort_order: 1 },
      { kaputt: true },
    ],
  };

  it('liest Felder, Titelbild und sortiert die Einträge, ohne kaputte mitzunehmen', () => {
    const loadout = mapLoadoutRow(row);
    expect(loadout).toMatchObject({
      id: 'l1',
      name: 'Alpen',
      description: 'Hüttentour',
      tripDate: '2026-08-01',
      activityTypes: ['hiking', 'camping'],
      heroImageCfId: 'cf-1',
      isVip: false,
    });
    expect(loadout?.items.map((item) => item.id)).toEqual(['a', 'b']);
  });

  it('kennt nur echte Jahreszeiten', () => {
    expect(mapLoadoutRow(row)?.seasons).toEqual(['summer']);
  });

  it('versteht eine Einbettung als Array und fehlendes Titelbild', () => {
    expect(mapLoadoutRow({ ...row, hero: [{ cf_image_id: 'cf-2' }] })?.heroImageCfId).toBe('cf-2');
    expect(mapLoadoutRow({ ...row, hero: null })?.heroImageCfId).toBeNull();
    expect(mapLoadoutRow({ ...row, hero: [] })?.heroImageCfId).toBeNull();
  });

  it('kommt mit fehlenden Listen zurecht', () => {
    const loadout = mapLoadoutRow({ id: 'l2', name: 'Leer', activity_types: null, seasons: null, loadout_items: null });
    expect(loadout).toMatchObject({ activityTypes: [], seasons: [], items: [], tripDate: null });
  });

  it('überspringt unlesbare Zeilen', () => {
    expect(mapLoadoutRows([row, { kaputt: true }])).toHaveLength(1);
  });
});

describe('Schreibformate', () => {
  it('toLoadoutRow schreibt nur gesetzte Felder in Spaltennamen', () => {
    expect(toLoadoutRow({ name: 'A', tripDate: null, activityTypes: ['hiking'] })).toEqual({
      name: 'A',
      trip_date: null,
      activity_types: ['hiking'],
    });
    expect(toLoadoutRow({})).toEqual({});
  });

  it('toLoadoutItemRow schreibt nur geänderte Eigenschaften', () => {
    expect(toLoadoutItemRow({ quantity: 3, isWorn: false })).toEqual({ quantity: 3, is_worn: false });
    expect(toLoadoutItemRow({ isConsumable: true, isLuxury: true })).toEqual({ is_consumable: true, is_luxury: true });
    expect(toLoadoutItemRow({})).toEqual({});
  });
});
