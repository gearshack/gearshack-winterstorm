import {
  buildCategoryIndex,
  categoryBreadcrumb,
  categoryName,
  categoryPath,
  childrenOf,
  classificationFor,
  parseCategories,
  searchCategories,
  topCategoryId,
} from '../index';

const rows = [
  { id: 'c1', parent_id: null, level: 1, label: 'Shelter', slug: 'shelter', sort_order: 1, i18n: { en: 'Shelter', de: 'Unterkunft' } },
  { id: 'c2', parent_id: 'c1', level: 2, label: 'Tents', slug: 'tents', sort_order: 1, i18n: { en: 'Tents', de: 'Zelte' } },
  { id: 'c3', parent_id: 'c2', level: 3, label: '1-Person Tents', slug: '1p', sort_order: 1, i18n: { en: '1-Person Tents', de: '1-Personen-Zelte' } },
  { id: 'c4', parent_id: 'c2', level: 3, label: '2-Person Tents', slug: '2p', sort_order: 2, i18n: { en: '2-Person Tents' } },
  { id: 'x1', parent_id: null, level: 1, label: 'Ünterwäsche', slug: 'base', sort_order: 2, i18n: {} },
  { id: 'bad', level: 9, label: 'kaputt', slug: 'bad' },
  { nonsense: true },
];

const index = buildCategoryIndex(parseCategories(rows));

describe('Kategorien', () => {
  it('überspringt unbrauchbare Zeilen', () => {
    expect(parseCategories(rows)).toHaveLength(5);
  });

  it('wählt den Namen nach Sprache mit Rückfall auf Englisch und Label', () => {
    expect(categoryName(index.byId.get('c2')!, 'de')).toBe('Zelte');
    expect(categoryName(index.byId.get('c4')!, 'de')).toBe('2-Person Tents');
    expect(categoryName(index.byId.get('x1')!, 'de')).toBe('Ünterwäsche');
  });

  it('liefert Kinder sortiert und den Pfad bis zur Wurzel', () => {
    expect(childrenOf(index, 'c2', 'en').map((c) => c.id)).toEqual(['c3', 'c4']);
    expect(categoryPath(index, 'c3').map((c) => c.id)).toEqual(['c1', 'c2', 'c3']);
    expect(categoryBreadcrumb(index, 'c3', 'de')).toBe('Unterkunft › Zelte › 1-Personen-Zelte');
    expect(categoryPath(index, null)).toEqual([]);
    expect(categoryPath(index, 'unbekannt')).toEqual([]);
  });

  it('bricht bei zyklischen Verweisen ab', () => {
    const cyc = buildCategoryIndex(
      parseCategories([
        { id: 'a', parent_id: 'b', level: 1, label: 'A', slug: 'a' },
        { id: 'b', parent_id: 'a', level: 2, label: 'B', slug: 'b' },
      ]),
    );
    expect(categoryPath(cyc, 'a').length).toBeLessThanOrEqual(2);
  });

  it('ordnet gewählte Kategorie den drei Spalten zu', () => {
    expect(classificationFor(index, 'c3')).toEqual({ categoryId: 'c1', subcategoryId: 'c2', productTypeId: 'c3' });
    expect(classificationFor(index, 'c2')).toEqual({ categoryId: 'c1', subcategoryId: 'c2', productTypeId: null });
  });

  it('findet die Hauptkategorie auch bei nur teilweise gesetzter Einordnung', () => {
    expect(topCategoryId(index, { productTypeId: null, subcategoryId: 'c2', categoryId: null })).toBe('c1');
    expect(topCategoryId(index, { productTypeId: null, subcategoryId: null, categoryId: null })).toBeNull();
  });

  it('sucht ohne Beachtung von Akzenten und Groß-/Kleinschreibung, Namenstreffer zuerst', () => {
    expect(searchCategories(index, 'ZELT', 'de').map((h) => h.category.id)).toEqual(['c2', 'c3', 'c4']);
    expect(searchCategories(index, '2-person', 'en').map((h) => h.category.id)).toEqual(['c4']);
    expect(searchCategories(index, '   ', 'en')).toEqual([]);
    expect(searchCategories(index, 'unterkunft', 'de').map((h) => h.category.id)).toEqual(['c2', 'c3', 'c4']);
  });
});
