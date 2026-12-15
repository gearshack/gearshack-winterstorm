import { loadoutItem, referenceItem } from '@/test/loadout-fixtures';

import { buildSnapshotRows, snapshotTotalWeight, type SnapshotGear } from '../snapshot';

const gear = new Map<string, SnapshotGear>([
  ['tent', { id: 'tent', name: 'Hornet 2P', brand: 'NEMO', weightGrams: 850 }],
  ['stove', { id: 'stove', name: 'Kocher', brand: null, weightGrams: null }],
]);

describe('buildSnapshotRows', () => {
  it('übernimmt Name, Marke und Gewicht verknüpfter Teile und startet als "genutzt"', () => {
    const rows = buildSnapshotRows([loadoutItem({ id: 'i1', gear_item_id: 'tent' })], gear, 't1', 'u1');
    expect(rows).toEqual([
      { trip_id: 't1', gear_item_id: 'tent', user_id: 'u1', snapshot_name: 'Hornet 2P', snapshot_brand: 'NEMO', snapshot_weight_grams: 850, was_used: true },
    ]);
  });

  it('multipliziert das Gewicht mit der Stückzahl der Packliste', () => {
    const rows = buildSnapshotRows([loadoutItem({ gear_item_id: 'tent', quantity: 3 })], gear, 't1', 'u1');
    expect(rows[0].snapshot_weight_grams).toBe(2550);
  });

  it('behält ein fehlendes Gewicht als null', () => {
    const rows = buildSnapshotRows([loadoutItem({ gear_item_id: 'stove', quantity: 2 })], gear, 't1', 'u1');
    expect(rows[0].snapshot_weight_grams).toBeNull();
  });

  it('übernimmt Referenzeinträge ohne Inventarverknüpfung', () => {
    const rows = buildSnapshotRows([referenceItem({ ref_name: 'Daunenjacke', ref_brand: 'Rab', ref_weight_g: 300, quantity: 2 })], gear, 't1', 'u1');
    expect(rows).toEqual([
      { trip_id: 't1', gear_item_id: null, user_id: 'u1', snapshot_name: 'Daunenjacke', snapshot_brand: 'Rab', snapshot_weight_grams: 600, was_used: true },
    ]);
  });

  it('überspringt Teile, die nicht mehr im Inventar sind', () => {
    expect(buildSnapshotRows([loadoutItem({ gear_item_id: 'geloescht' })], gear, 't1', 'u1')).toEqual([]);
  });
});

describe('snapshotTotalWeight', () => {
  it('summiert die Gewichte', () => {
    expect(snapshotTotalWeight([{ snapshot_weight_grams: 850 }, { snapshot_weight_grams: null }, { snapshot_weight_grams: 150 }])).toBe(1000);
  });

  it('liefert null, wenn nichts Gewogenes dabei ist', () => {
    expect(snapshotTotalWeight([])).toBeNull();
    expect(snapshotTotalWeight([{ snapshot_weight_grams: null }])).toBeNull();
  });
});
