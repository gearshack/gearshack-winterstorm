import { topCategoryId, type CategoryIndex } from '@/features/categories';

import type { GearItem, GearStatus } from './gear-item';

export type GearSort = 'recent' | 'name' | 'weightDesc' | 'weightAsc' | 'priceDesc';
export const GEAR_SORTS: readonly GearSort[] = ['recent', 'name', 'weightDesc', 'weightAsc', 'priceDesc'];

export interface GearFilter {
  query: string;
  /** 'all' zeigt jeden Status. */
  status: GearStatus | 'all';
  /** Hauptkategorie (Ebene 1) oder null für alle. */
  categoryId: string | null;
  favouritesOnly: boolean;
}

export const DEFAULT_GEAR_FILTER: GearFilter = { query: '', status: 'own', categoryId: null, favouritesOnly: false };

/** Kleinschreibung ohne Akzente, damit "zelt" auch "Zelt" und "Zéro" "zero" findet. */
export function normalizeSearch(text: string): string {
  return text
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

export function filterGearItems(items: readonly GearItem[], filter: GearFilter, index: CategoryIndex): GearItem[] {
  const needle = normalizeSearch(filter.query.trim());
  return items.filter((item) => {
    if (filter.status !== 'all' && item.status !== filter.status) return false;
    if (filter.favouritesOnly && !item.isFavourite) return false;
    if (filter.categoryId && topCategoryId(index, item) !== filter.categoryId) return false;
    if (needle === '') return true;
    const haystack = normalizeSearch([item.name, item.brand, item.modelNumber, item.color].filter(Boolean).join(' '));
    return haystack.includes(needle);
  });
}

/** Teile ohne Wert (Gewicht/Preis) stehen bei Sortierungen nach diesem Wert immer am Ende. */
function compareNullable(a: number | null, b: number | null, direction: 1 | -1): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return (a - b) * direction;
}

export function sortGearItems(items: readonly GearItem[], sort: GearSort, locale: string): GearItem[] {
  const byName = (a: GearItem, b: GearItem) => a.name.localeCompare(b.name, locale, { sensitivity: 'base' });
  const copy = [...items];
  switch (sort) {
    case 'name':
      return copy.sort(byName);
    case 'weightDesc':
      return copy.sort((a, b) => compareNullable(a.weightGrams, b.weightGrams, -1) || byName(a, b));
    case 'weightAsc':
      return copy.sort((a, b) => compareNullable(a.weightGrams, b.weightGrams, 1) || byName(a, b));
    case 'priceDesc':
      return copy.sort((a, b) => compareNullable(a.pricePaid, b.pricePaid, -1) || byName(a, b));
    case 'recent':
      return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || byName(a, b));
  }
}

export interface GearTotals {
  /** Anzahl der Teile inklusive Stückzahl (3 Heringe zählen als 3). */
  pieces: number;
  /** Anzahl der Einträge. */
  entries: number;
  /** Gesamtgewicht in Gramm, Stückzahl berücksichtigt. */
  weightGrams: number;
  /** Einträge ohne Gewicht (Summe ist dann nur eine Untergrenze). */
  withoutWeight: number;
}

export function summarizeGear(items: readonly GearItem[]): GearTotals {
  let pieces = 0;
  let weightGrams = 0;
  let withoutWeight = 0;
  for (const item of items) {
    pieces += item.quantity;
    if (item.weightGrams === null) withoutWeight += 1;
    else weightGrams += item.weightGrams * item.quantity;
  }
  return { pieces, entries: items.length, weightGrams, withoutWeight };
}

/** Hauptkategorien, die in der Liste vorkommen, mit Anzahl (für die Filterleiste). */
export function categoriesInUse(
  items: readonly GearItem[],
  index: CategoryIndex,
): { id: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const id = topCategoryId(index, item);
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts.entries()].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count);
}
