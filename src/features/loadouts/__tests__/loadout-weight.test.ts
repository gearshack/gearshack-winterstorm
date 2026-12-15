import { buildCategoryIndex, parseCategories } from '@/features/categories';
import { gearItem } from '@/test/gear-fixtures';
import { loadoutItem, referenceItem } from '@/test/loadout-fixtures';

import { groupByCategory, packClass, resolveEntries, summarizeWeights } from '../loadout-weight';

const gear = [
  gearItem({ id: 'tent', name: 'Hornet 2P', brand: 'NEMO', weight_grams: 850, category_id: 'shelter' }),
  gearItem({ id: 'quilt', name: 'Quilt', weight_grams: 500, category_id: 'sleep' }),
  gearItem({ id: 'spoon', name: 'Löffel', weight_grams: null, category_id: 'cook' }),
  gearItem({ id: 'jacket', name: 'Regenjacke', weight_grams: 300, category_id: 'clothing' }),
];
const byId = new Map(gear.map((item) => [item.id, item]));

describe('resolveEntries', () => {
  it('nimmt Name, Marke und Gewicht vom Inventarteil und die Stückzahl aus der Packliste', () => {
    const [entry] = resolveEntries([loadoutItem({ gear_item_id: 'tent', quantity: 2 })], byId);
    expect(entry).toMatchObject({ name: 'Hornet 2P', brand: 'NEMO', unitWeightGrams: 850, weightGrams: 1700 });
  });

  it('nutzt bei Referenzeinträgen die eigenen Angaben', () => {
    const [entry] = resolveEntries([referenceItem({ ref_weight_g: 300, quantity: 2, ref_brand: 'Rab' })], byId);
    expect(entry).toMatchObject({ name: 'Daunenjacke', brand: 'Rab', unitWeightGrams: 300, weightGrams: 600 });
  });

  it('meldet ein Teil, das nicht im Inventar steht, ohne Namen und ohne Gewicht', () => {
    const [entry] = resolveEntries([loadoutItem({ gear_item_id: 'weg' })], byId);
    expect(entry).toMatchObject({ name: null, unitWeightGrams: null, weightGrams: 0 });
  });

  it('zählt unbekanntes Gewicht als 0', () => {
    const [entry] = resolveEntries([loadoutItem({ gear_item_id: 'spoon', quantity: 3 })], byId);
    expect(entry).toMatchObject({ unitWeightGrams: null, weightGrams: 0 });
  });
});

describe('summarizeWeights (Rechenregeln der Web-App)', () => {
  it('summiert Gewicht mal Stückzahl', () => {
    const entries = resolveEntries(
      [loadoutItem({ id: 'a', gear_item_id: 'tent', quantity: 1 }), loadoutItem({ id: 'b', gear_item_id: 'quilt', quantity: 2 })],
      byId,
    );
    const weights = summarizeWeights(entries);
    expect(weights).toMatchObject({ totalGrams: 1850, baseGrams: 1850, entries: 2, pieces: 3, withoutWeight: 0 });
  });

  it('zieht Getragenes und Verbrauchbares vom Basisgewicht ab', () => {
    const entries = resolveEntries(
      [
        loadoutItem({ id: 'a', gear_item_id: 'tent' }),
        loadoutItem({ id: 'b', gear_item_id: 'jacket', is_worn: true }),
        loadoutItem({ id: 'c', gear_item_id: 'quilt', is_consumable: true }),
      ],
      byId,
    );
    expect(summarizeWeights(entries)).toMatchObject({
      totalGrams: 1650,
      baseGrams: 850,
      wornGrams: 300,
      consumableGrams: 500,
    });
  });

  it('zieht ein Teil, das getragen und verbrauchbar ist, nur einmal ab', () => {
    const entries = resolveEntries(
      [loadoutItem({ id: 'a', gear_item_id: 'tent' }), loadoutItem({ id: 'b', gear_item_id: 'jacket', is_worn: true, is_consumable: true })],
      byId,
    );
    const weights = summarizeWeights(entries);
    expect(weights.baseGrams).toBe(850);
    expect(weights.wornGrams).toBe(300);
    expect(weights.consumableGrams).toBe(300);
  });

  it('rechnet Luxus nur mit, zieht ihn aber nicht vom Basisgewicht ab', () => {
    const entries = resolveEntries([loadoutItem({ gear_item_id: 'tent', is_luxury: true })], byId);
    expect(summarizeWeights(entries)).toMatchObject({ baseGrams: 850, luxuryGrams: 850 });
  });

  it('wendet die Stückzahl auch auf Getragenes an', () => {
    const entries = resolveEntries([loadoutItem({ gear_item_id: 'jacket', is_worn: true, quantity: 2 })], byId);
    expect(summarizeWeights(entries)).toMatchObject({ totalGrams: 600, wornGrams: 600, baseGrams: 0 });
  });

  it('zählt Einträge ohne Gewicht', () => {
    const entries = resolveEntries(
      [loadoutItem({ id: 'a', gear_item_id: 'spoon' }), loadoutItem({ id: 'b', gear_item_id: 'weg' }), loadoutItem({ id: 'c', gear_item_id: 'tent' })],
      byId,
    );
    expect(summarizeWeights(entries)).toMatchObject({ withoutWeight: 2, totalGrams: 850 });
  });

  it('ergibt für eine leere Liste lauter Nullen', () => {
    expect(summarizeWeights([])).toEqual({
      totalGrams: 0,
      baseGrams: 0,
      wornGrams: 0,
      consumableGrams: 0,
      luxuryGrams: 0,
      entries: 0,
      pieces: 0,
      withoutWeight: 0,
    });
  });
});

describe('packClass', () => {
  it.each([
    [0, 'ultralight'],
    [4499, 'ultralight'],
    [4500, 'light'],
    [6999, 'light'],
    [7000, 'standard'],
    [8999, 'standard'],
    [9000, 'heavy'],
    [11999, 'heavy'],
    [12000, 'very_heavy'],
  ])('%d g ist %s', (grams, expected) => {
    expect(packClass(grams)).toBe(expected);
  });
});

describe('groupByCategory', () => {
  const index = buildCategoryIndex(
    parseCategories([
      { id: 'shelter', parent_id: null, level: 1, label: 'Shelter', slug: 's', i18n: { en: 'Shelter' } },
      { id: 'tents', parent_id: 'shelter', level: 2, label: 'Tents', slug: 't', i18n: { en: 'Tents' } },
      { id: 'sleep', parent_id: null, level: 1, label: 'Sleep', slug: 'sl', i18n: { en: 'Sleep' } },
    ]),
  );

  it('ordnet nach Hauptkategorie, schwerste Gruppe zuerst, ohne Kategorie zuletzt', () => {
    const entries = resolveEntries(
      [
        loadoutItem({ id: 'a', gear_item_id: 'quilt' }),
        loadoutItem({ id: 'b', gear_item_id: 'tent' }),
        loadoutItem({ id: 'c', gear_item_id: 'spoon' }),
        loadoutItem({ id: 'd', gear_item_id: 'jacket' }),
      ],
      new Map([
        ['quilt', gearItem({ id: 'quilt', name: 'Quilt', weight_grams: 500, category_id: 'sleep' })],
        ['tent', gearItem({ id: 'tent', name: 'Zelt', weight_grams: 850, subcategory_id: 'tents' })],
        ['spoon', gearItem({ id: 'spoon', name: 'Löffel', weight_grams: 20 })],
        ['jacket', gearItem({ id: 'jacket', name: 'Jacke', weight_grams: 300 })],
      ]),
    );
    const groups = groupByCategory(entries, index, 'en');
    expect(groups.map((group) => [group.categoryId, group.weightGrams])).toEqual([
      ['shelter', 850],
      ['sleep', 500],
      [null, 320],
    ]);
    // Innerhalb der Gruppe das schwerste Teil zuerst.
    expect(groups[2].entries.map((entry) => entry.name)).toEqual(['Jacke', 'Löffel']);
  });
});
