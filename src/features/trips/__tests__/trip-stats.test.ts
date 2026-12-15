import { trip, tripGear } from '@/test/trip-fixtures';

import { computeTripDays, filterTrips, groupTrips, isTripRunning, summarizeTripGear, visibleTripGear } from '../trip-stats';

describe('computeTripDays', () => {
  it('zählt Start und Ende mit, ohne Enddatum einen Tag', () => {
    expect(computeTripDays('2026-08-10', null)).toBe(1);
    expect(computeTripDays('2026-08-10', '2026-08-10')).toBe(1);
    expect(computeTripDays('2026-08-10', '2026-08-17')).toBe(8);
  });

  it('verliert über die Zeitumstellung hinweg keinen Tag', () => {
    expect(computeTripDays('2026-03-27', '2026-03-30')).toBe(4);
    expect(computeTripDays('2026-10-24', '2026-10-27')).toBe(4);
  });

  it('liefert nie weniger als einen Tag', () => {
    expect(computeTripDays('2026-08-10', '2026-08-01')).toBe(1);
  });
});

describe('groupTrips', () => {
  const today = '2026-08-15';
  const trips = [
    trip({ id: 'alt', title: 'Alt', start_date: '2026-05-01', end_date: '2026-05-03' }),
    trip({ id: 'jung', title: 'Jünger', start_date: '2026-07-01' }),
    trip({ id: 'laeuft', title: 'Läuft', start_date: '2026-08-12', end_date: '2026-08-18' }),
    trip({ id: 'heute', title: 'Heute', start_date: '2026-08-15' }),
    trip({ id: 'spaeter', title: 'Später', start_date: '2026-09-20' }),
    trip({ id: 'gestern', title: 'Gestern', start_date: '2026-08-14' }),
  ];

  it('trennt anstehende (inklusive laufender) und vergangene Touren', () => {
    const { upcoming, past } = groupTrips(trips, today);
    expect(upcoming.map((t) => t.id)).toEqual(['laeuft', 'heute', 'spaeter']);
    expect(past.map((t) => t.id)).toEqual(['gestern', 'jung', 'alt']);
  });

  it('behandelt eine mehrtägige Tour am letzten Tag noch als anstehend', () => {
    const { upcoming } = groupTrips([trip({ id: 'x', start_date: '2026-08-10', end_date: '2026-08-15' })], today);
    expect(upcoming).toHaveLength(1);
  });
});

describe('isTripRunning', () => {
  it('erkennt laufende Touren', () => {
    expect(isTripRunning(trip({ start_date: '2026-08-12', end_date: '2026-08-18' }), '2026-08-15')).toBe(true);
    expect(isTripRunning(trip({ start_date: '2026-08-15' }), '2026-08-15')).toBe(true);
    expect(isTripRunning(trip({ start_date: '2026-08-16' }), '2026-08-15')).toBe(false);
    expect(isTripRunning(trip({ start_date: '2026-08-01', end_date: '2026-08-14' }), '2026-08-15')).toBe(false);
  });
});

describe('filterTrips', () => {
  const trips = [trip({ id: 'a', title: 'Kungsleden', location: 'Abisko' }), trip({ id: 'b', title: 'Alpen', description: 'Hüttentour' })];

  it('sucht in Name, Ort und Beschreibung, ohne Groß-/Kleinschreibung und Akzente', () => {
    expect(filterTrips(trips, 'abisko').map((t) => t.id)).toEqual(['a']);
    expect(filterTrips(trips, 'huttentour').map((t) => t.id)).toEqual(['b']);
    expect(filterTrips(trips, 'ALPEN').map((t) => t.id)).toEqual(['b']);
  });

  it('zeigt ohne Suchbegriff alles', () => {
    expect(filterTrips(trips, '  ')).toHaveLength(2);
  });
});

describe('summarizeTripGear', () => {
  it('trennt genutztes und nicht genutztes Gewicht', () => {
    const totals = summarizeTripGear([
      tripGear({ id: '1', snapshot_weight_grams: 850 }),
      tripGear({ id: '2', snapshot_weight_grams: 300, was_used: false }),
      tripGear({ id: '3', snapshot_weight_grams: 200, was_used: false }),
      tripGear({ id: '4', snapshot_weight_grams: null }),
    ]);
    expect(totals).toEqual({
      entries: 4,
      usedCount: 2,
      unusedCount: 2,
      totalGrams: 1350,
      usedGrams: 850,
      unusedGrams: 500,
      withoutWeight: 1,
    });
  });

  it('liefert für eine leere Liste Nullen', () => {
    expect(summarizeTripGear([])).toMatchObject({ entries: 0, totalGrams: 0, unusedGrams: 0 });
  });
});

describe('visibleTripGear', () => {
  const items = [
    tripGear({ id: '1', snapshot_name: 'Becher', snapshot_weight_grams: 40 }),
    tripGear({ id: '2', snapshot_name: 'Zelt', snapshot_weight_grams: 850 }),
    tripGear({ id: '3', snapshot_name: 'Anker', snapshot_weight_grams: 40, was_used: false }),
    tripGear({ id: '4', snapshot_name: 'Ohne Gewicht', snapshot_weight_grams: null, was_used: false }),
  ];

  it('sortiert das schwerste Teil zuerst, bei Gleichstand nach Name, ohne Gewicht zuletzt', () => {
    expect(visibleTripGear(items, 'all', 'de').map((i) => i.id)).toEqual(['2', '3', '1', '4']);
  });

  it('filtert nach genutzt und nicht genutzt', () => {
    expect(visibleTripGear(items, 'used', 'de').map((i) => i.id)).toEqual(['2', '1']);
    expect(visibleTripGear(items, 'unused', 'de').map((i) => i.id)).toEqual(['3', '4']);
  });

  it('verändert die übergebene Liste nicht', () => {
    const copy = [...items];
    visibleTripGear(items, 'all', 'de');
    expect(items).toEqual(copy);
  });
});
