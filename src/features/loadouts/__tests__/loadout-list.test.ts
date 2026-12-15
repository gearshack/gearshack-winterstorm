import { loadout } from '@/test/loadout-fixtures';

import { filterLoadouts, sortLoadouts } from '../loadout-list';
import type { LoadoutWeights } from '../loadout-weight';

const weights = (baseGrams: number): LoadoutWeights => ({
  totalGrams: baseGrams,
  baseGrams,
  wornGrams: 0,
  consumableGrams: 0,
  luxuryGrams: 0,
  entries: 1,
  pieces: 1,
  withoutWeight: 0,
});

const alpen = loadout({ id: 'a', name: 'Alpen', description: 'Hüttentour mit Hüttenschlafsack', trip_date: '2026-08-01', created_at: '2026-01-01T00:00:00Z' });
const zelt = loadout({ id: 'b', name: 'Zelttour Norwegen', trip_date: '2026-03-01', created_at: '2026-03-01T00:00:00Z' });
const ohne = loadout({ id: 'c', name: 'Ärmelkanal', trip_date: null, created_at: '2026-02-01T00:00:00Z' });
const spaeter = loadout({ id: 'd', name: 'Dolomiten', trip_date: '2026-12-31', created_at: '2026-04-01T00:00:00Z' });
const all = [alpen, zelt, ohne, spaeter];
const w = new Map([
  ['a', weights(5000)],
  ['b', weights(3000)],
  ['c', weights(3000)],
  ['d', weights(9000)],
]);

describe('filterLoadouts', () => {
  it('sucht in Name und Beschreibung, ohne Akzente und Groß-/Kleinschreibung', () => {
    expect(filterLoadouts(all, 'armelkanal').map((l) => l.id)).toEqual(['c']);
    expect(filterLoadouts(all, 'HÜTTEN').map((l) => l.id)).toEqual(['a']);
    expect(filterLoadouts(all, '  ').map((l) => l.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('sortLoadouts', () => {
  const sorted = (sort: Parameters<typeof sortLoadouts>[1]) => sortLoadouts(all, sort, w, 'de', '2026-06-01').map((l) => l.id);

  it('recent: zuletzt angelegt zuerst', () => expect(sorted('recent')).toEqual(['d', 'b', 'c', 'a']));
  it('name: alphabetisch', () => expect(sorted('name')).toEqual(['a', 'c', 'd', 'b']));
  it('baseWeightAsc: leichteste zuerst, bei Gleichstand nach Name', () => expect(sorted('baseWeightAsc')).toEqual(['c', 'b', 'a', 'd']));
  it('baseWeightDesc: schwerste zuerst', () => expect(sorted('baseWeightDesc')).toEqual(['d', 'a', 'c', 'b']));
  it('tripDate: anstehende zuerst (nächste oben), dann vergangene, ohne Datum zuletzt', () =>
    expect(sorted('tripDate')).toEqual(['a', 'd', 'b', 'c']));
});
