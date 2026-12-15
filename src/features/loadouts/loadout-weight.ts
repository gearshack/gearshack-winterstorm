import { topCategoryId, type CategoryIndex } from '@/features/categories';
import { gearItemImage, type GearItem } from '@/features/inventory/gear-item';

import type { LoadoutItem } from './loadout';

/** Ein Packlisteneintrag mit den Angaben, die für Anzeige und Gewicht nötig sind. */
export interface WeightEntry {
  entry: LoadoutItem;
  /** Name des Teils; null, wenn das verknüpfte Teil nicht (mehr) im Inventar gefunden wird. */
  name: string | null;
  brand: string | null;
  /** Gewicht eines Stücks in Gramm; null, wenn unbekannt. */
  unitWeightGrams: number | null;
  /** Gewicht aller Stücke dieses Eintrags (Stückzahl der Packliste), unbekanntes Gewicht zählt als 0. */
  weightGrams: number;
  imageUri: string | null;
  productTypeId: string | null;
  subcategoryId: string | null;
  categoryId: string | null;
}

/**
 * Löst Einträge gegen das Inventar auf. Verknüpfte Einträge nehmen Name, Marke, Bild und Gewicht vom
 * Inventarteil, Referenzeinträge aus ihren eigenen Feldern. Die Stückzahl kommt immer aus der Packliste.
 */
export function resolveEntries(items: readonly LoadoutItem[], gearById: ReadonlyMap<string, GearItem>): WeightEntry[] {
  return items.map((entry) => {
    if (entry.kind === 'reference' && entry.reference) {
      const ref = entry.reference;
      return {
        entry,
        name: ref.name,
        brand: ref.brand,
        unitWeightGrams: ref.weightGrams,
        weightGrams: (ref.weightGrams ?? 0) * entry.quantity,
        imageUri: ref.imageUrl,
        productTypeId: ref.productTypeId,
        subcategoryId: null,
        categoryId: null,
      };
    }
    const gear = entry.gearItemId ? gearById.get(entry.gearItemId) : undefined;
    if (!gear) {
      return {
        entry,
        name: null,
        brand: null,
        unitWeightGrams: null,
        weightGrams: 0,
        imageUri: null,
        productTypeId: null,
        subcategoryId: null,
        categoryId: null,
      };
    }
    return {
      entry,
      name: gear.name,
      brand: gear.brand,
      unitWeightGrams: gear.weightGrams,
      weightGrams: (gear.weightGrams ?? 0) * entry.quantity,
      imageUri: gearItemImage(gear, 'thumbnail'),
      productTypeId: gear.productTypeId,
      subcategoryId: gear.subcategoryId,
      categoryId: gear.categoryId,
    };
  });
}

export interface LoadoutWeights {
  /** Alles, was in der Packliste steht. */
  totalGrams: number;
  /** Basisgewicht: Gesamtgewicht ohne am Körper getragene und verbrauchbare Teile (jedes nur einmal abgezogen). */
  baseGrams: number;
  wornGrams: number;
  consumableGrams: number;
  /** Luxusteile: nur zur Information, im Basisgewicht enthalten. */
  luxuryGrams: number;
  /** Anzahl der Einträge. */
  entries: number;
  /** Anzahl der Stücke (Stückzahlen addiert). */
  pieces: number;
  /** Einträge ohne bekanntes Gewicht: Die Summen sind dann Untergrenzen. */
  withoutWeight: number;
}

/**
 * Gewichtsrechnung wie in der Web-App (`calculateWeightSummary`): Gewicht mal Stückzahl der Packliste,
 * Basisgewicht = Gesamt − (getragen oder verbrauchbar), Luxus nur informativ.
 */
export function summarizeWeights(entries: readonly WeightEntry[]): LoadoutWeights {
  let totalGrams = 0;
  let wornGrams = 0;
  let consumableGrams = 0;
  let luxuryGrams = 0;
  let excludedGrams = 0;
  let pieces = 0;
  let withoutWeight = 0;

  for (const { entry, weightGrams, unitWeightGrams } of entries) {
    totalGrams += weightGrams;
    pieces += entry.quantity;
    if (unitWeightGrams === null) withoutWeight += 1;
    if (entry.isWorn) wornGrams += weightGrams;
    if (entry.isConsumable) consumableGrams += weightGrams;
    if (entry.isLuxury) luxuryGrams += weightGrams;
    if (entry.isWorn || entry.isConsumable) excludedGrams += weightGrams;
  }

  return {
    totalGrams,
    baseGrams: totalGrams - excludedGrams,
    wornGrams,
    consumableGrams,
    luxuryGrams,
    entries: entries.length,
    pieces,
    withoutWeight,
  };
}

export type PackClass = 'ultralight' | 'light' | 'standard' | 'heavy' | 'very_heavy';

/** Gewichtsklasse nach Basisgewicht (Schwellen wie in der Web-App, `getPackClass`). */
export function packClass(baseGrams: number): PackClass {
  if (baseGrams < 4500) return 'ultralight';
  if (baseGrams < 7000) return 'light';
  if (baseGrams < 9000) return 'standard';
  if (baseGrams < 12000) return 'heavy';
  return 'very_heavy';
}

export interface EntryGroup {
  /** Hauptkategorie (Ebene 1); null für Einträge ohne Kategorie. */
  categoryId: string | null;
  entries: WeightEntry[];
  weightGrams: number;
}

/**
 * Gruppiert Einträge nach Hauptkategorie. Gruppen stehen nach Gewicht absteigend, "ohne Kategorie" zuletzt;
 * innerhalb einer Gruppe das schwerste Teil zuerst (dort lässt sich am meisten sparen).
 */
export function groupByCategory(entries: readonly WeightEntry[], index: CategoryIndex, locale: string): EntryGroup[] {
  const groups = new Map<string | null, EntryGroup>();
  for (const item of entries) {
    const key = topCategoryId(index, item);
    const group = groups.get(key) ?? { categoryId: key, entries: [], weightGrams: 0 };
    group.entries.push(item);
    group.weightGrams += item.weightGrams;
    groups.set(key, group);
  }
  const byName = (a: WeightEntry, b: WeightEntry) => (a.name ?? '').localeCompare(b.name ?? '', locale, { sensitivity: 'base' });
  return [...groups.values()]
    .map((group) => ({ ...group, entries: [...group.entries].sort((a, b) => b.weightGrams - a.weightGrams || byName(a, b)) }))
    .sort((a, b) => {
      if (a.categoryId === null) return 1;
      if (b.categoryId === null) return -1;
      return b.weightGrams - a.weightGrams;
    });
}
