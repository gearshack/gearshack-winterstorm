import { buildCategoryIndex, parseCategories } from '@/features/categories';

import { mapGearItemRow, type GearItem } from '../gear-item';
import { categoriesInUse, DEFAULT_GEAR_FILTER, filterGearItems, sortGearItems, summarizeGear } from '../gear-list';

const index = buildCategoryIndex(
  parseCategories([
    { id: 'shelter', parent_id: null, level: 1, label: 'Shelter', slug: 's' },
    { id: 'tents', parent_id: 'shelter', level: 2, label: 'Tents', slug: 't' },
    { id: 'sleep', parent_id: null, level: 1, label: 'Sleep', slug: 'sl' },
  ]),
);

function item(over: Record<string, unknown>): GearItem {
  return mapGearItemRow({ id: 'x', name: 'x', quantity: 1, created_at: '2026-01-01T00:00:00Z', ...over })!;
}

const items = [
  item({ id: '1', name: 'Hornet 2P', brand: 'NEMO', weight_grams: 850, price_paid: 400, subcategory_id: 'tents', created_at: '2026-01-03T00:00:00Z', is_favourite: true }),
  item({ id: '2', name: 'Quilt', brand: 'Enlightened Equipment', weight_grams: 500, price_paid: 300, category_id: 'sleep', created_at: '2026-01-02T00:00:00Z' }),
  item({ id: '3', name: 'Zéro Stakes', weight_grams: 20, quantity: 6, status: 'wishlist', created_at: '2026-01-01T00:00:00Z' }),
  item({ id: '4', name: 'Ärmlinge', weight_grams: null, price_paid: null, created_at: '2026-01-04T00:00:00Z' }),
];

describe('filterGearItems', () => {
  const all = { ...DEFAULT_GEAR_FILTER, status: 'all' as const };

  it('filtert nach Status', () => {
    expect(filterGearItems(items, DEFAULT_GEAR_FILTER, index).map((i) => i.id)).toEqual(['1', '2', '4']);
    expect(filterGearItems(items, { ...all, status: 'wishlist' }, index).map((i) => i.id)).toEqual(['3']);
  });

  it('sucht ohne Akzente und Groß-/Kleinschreibung in Name und Marke', () => {
    expect(filterGearItems(items, { ...all, query: 'zero' }, index).map((i) => i.id)).toEqual(['3']);
    expect(filterGearItems(items, { ...all, query: 'ENLIGHTENED' }, index).map((i) => i.id)).toEqual(['2']);
    expect(filterGearItems(items, { ...all, query: 'armlinge' }, index).map((i) => i.id)).toEqual(['4']);
  });

  it('filtert nach Hauptkategorie auch über Unterkategorien und nach Favoriten', () => {
    expect(filterGearItems(items, { ...all, categoryId: 'shelter' }, index).map((i) => i.id)).toEqual(['1']);
    expect(filterGearItems(items, { ...all, favouritesOnly: true }, index).map((i) => i.id)).toEqual(['1']);
  });
});

describe('sortGearItems', () => {
  const ids = (sorted: GearItem[]) => sorted.map((i) => i.id);

  it('sortiert nach Neuheit und Name', () => {
    expect(ids(sortGearItems(items, 'recent', 'en'))).toEqual(['4', '1', '2', '3']);
    expect(ids(sortGearItems(items, 'name', 'de'))).toEqual(['4', '1', '2', '3']);
  });

  it('stellt Teile ohne Wert bei Gewicht und Preis ans Ende, in beiden Richtungen', () => {
    expect(ids(sortGearItems(items, 'weightDesc', 'en'))).toEqual(['1', '2', '3', '4']);
    expect(ids(sortGearItems(items, 'weightAsc', 'en'))).toEqual(['3', '2', '1', '4']);
    expect(ids(sortGearItems(items, 'priceDesc', 'en')).slice(0, 2)).toEqual(['1', '2']);
  });

  it('verändert die Eingabe nicht', () => {
    const copy = [...items];
    sortGearItems(items, 'weightDesc', 'en');
    expect(items).toEqual(copy);
  });
});

describe('summarizeGear', () => {
  it('rechnet Stückzahlen ein und zählt Teile ohne Gewicht', () => {
    expect(summarizeGear(items)).toEqual({ pieces: 9, entries: 4, weightGrams: 850 + 500 + 120, withoutWeight: 1 });
    expect(summarizeGear([])).toEqual({ pieces: 0, entries: 0, weightGrams: 0, withoutWeight: 0 });
  });
});

describe('categoriesInUse', () => {
  it('zählt Hauptkategorien absteigend', () => {
    expect(categoriesInUse(items, index)).toEqual([
      { id: 'shelter', count: 1 },
      { id: 'sleep', count: 1 },
    ]);
  });
});
