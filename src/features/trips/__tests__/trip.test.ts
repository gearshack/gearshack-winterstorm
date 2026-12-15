import { mapTripGearItemRow, mapTripGearItemRows, mapTripRow, mapTripRows, toTripRow } from '../trip';

describe('mapTripRow', () => {
  it('liest eine vollständige Zeile', () => {
    const trip = mapTripRow({
      id: 't1',
      title: 'Kungsleden',
      description: 'Nordschweden',
      location: 'Abisko',
      start_date: '2026-08-10',
      end_date: '2026-08-17',
      activity_type: 'hiking',
      loadout_id: 'l1',
      total_weight_grams: 8200,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-02T00:00:00Z',
    });
    expect(trip).toEqual({
      id: 't1',
      title: 'Kungsleden',
      description: 'Nordschweden',
      location: 'Abisko',
      startDate: '2026-08-10',
      endDate: '2026-08-17',
      activityType: 'hiking',
      loadoutId: 'l1',
      totalWeightGrams: 8200,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    });
  });

  it('macht fehlende Felder zu null und kürzt Zeitstempel auf das Datum', () => {
    const trip = mapTripRow({ id: 't1', title: 'Kurz', start_date: '2026-08-10T00:00:00+00:00', end_date: null });
    expect(trip).toMatchObject({ description: null, location: null, startDate: '2026-08-10', endDate: null, activityType: null, loadoutId: null, totalWeightGrams: null });
  });

  it('verwirft Zeilen ohne Titel oder mit unlesbarem Datum', () => {
    expect(mapTripRow({ id: 't1', start_date: '2026-08-10' })).toBeNull();
    expect(mapTripRow({ id: 't1', title: 'X', start_date: 'morgen' })).toBeNull();
    expect(mapTripRows([{ kaputt: true }, { id: 't2', title: 'Ok', start_date: '2026-01-01' }])).toHaveLength(1);
  });
});

describe('mapTripGearItemRow', () => {
  it('liest einen Schnappschuss-Eintrag', () => {
    expect(
      mapTripGearItemRow({ id: 'a', trip_id: 't1', gear_item_id: 'g1', was_used: false, notes: null, snapshot_name: 'Zelt', snapshot_brand: 'NEMO', snapshot_weight_grams: 850, created_at: 'x' }),
    ).toEqual({ id: 'a', tripId: 't1', gearItemId: 'g1', wasUsed: false, notes: null, name: 'Zelt', brand: 'NEMO', weightGrams: 850, createdAt: 'x' });
  });

  it('nimmt "genutzt" an, wenn der Wert fehlt, und überspringt unlesbare Zeilen', () => {
    expect(mapTripGearItemRow({ id: 'a', trip_id: 't1', snapshot_name: 'Zelt' })?.wasUsed).toBe(true);
    expect(mapTripGearItemRows([{ id: 'a' }, { id: 'b', trip_id: 't1', snapshot_name: 'Zelt' }])).toHaveLength(1);
  });
});

describe('toTripRow', () => {
  it('schreibt nur gesetzte Felder in Datenbank-Spalten', () => {
    expect(toTripRow({ title: 'A', startDate: '2026-08-10', endDate: null })).toEqual({ title: 'A', start_date: '2026-08-10', end_date: null });
    expect(toTripRow({})).toEqual({});
  });
});
