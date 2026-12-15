import { normalizeSearch } from '@/features/inventory/gear-list';

import type { Loadout } from './loadout';
import type { LoadoutWeights } from './loadout-weight';

export type LoadoutSort = 'recent' | 'name' | 'tripDate' | 'baseWeightAsc' | 'baseWeightDesc';
export const LOADOUT_SORTS: readonly LoadoutSort[] = ['recent', 'name', 'tripDate', 'baseWeightAsc', 'baseWeightDesc'];

/** Sucht in Name und Beschreibung, ohne Groß-/Kleinschreibung und Akzente. */
export function filterLoadouts(loadouts: readonly Loadout[], query: string): Loadout[] {
  const needle = normalizeSearch(query.trim());
  if (needle === '') return [...loadouts];
  return loadouts.filter((loadout) => normalizeSearch(`${loadout.name} ${loadout.description ?? ''}`).includes(needle));
}

/**
 * Sortiert Packlisten. Bei der Reisedatum-Sortierung stehen anstehende Reisen zuerst (nächstes Datum oben),
 * vergangene danach (jüngste zuerst), Listen ohne Datum zuletzt.
 */
export function sortLoadouts(
  loadouts: readonly Loadout[],
  sort: LoadoutSort,
  weights: ReadonlyMap<string, LoadoutWeights>,
  locale: string,
  today: string,
): Loadout[] {
  const byName = (a: Loadout, b: Loadout) => a.name.localeCompare(b.name, locale, { sensitivity: 'base' });
  const base = (loadout: Loadout) => weights.get(loadout.id)?.baseGrams ?? 0;
  const copy = [...loadouts];

  switch (sort) {
    case 'name':
      return copy.sort(byName);
    case 'baseWeightAsc':
      return copy.sort((a, b) => base(a) - base(b) || byName(a, b));
    case 'baseWeightDesc':
      return copy.sort((a, b) => base(b) - base(a) || byName(a, b));
    case 'tripDate':
      return copy.sort((a, b) => {
        if (a.tripDate === null && b.tripDate === null) return byName(a, b);
        if (a.tripDate === null) return 1;
        if (b.tripDate === null) return -1;
        const aUpcoming = a.tripDate >= today;
        const bUpcoming = b.tripDate >= today;
        if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
        return aUpcoming ? a.tripDate.localeCompare(b.tripDate) : b.tripDate.localeCompare(a.tripDate);
      });
    case 'recent':
      return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || byName(a, b));
  }
}
