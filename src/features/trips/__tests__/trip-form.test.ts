import { trip } from '@/test/trip-fixtures';

import { emptyTripForm, isValidDateOnly, parseTripForm, tripFormFromTrip } from '../trip-form';

const valid = { ...emptyTripForm('2026-08-10'), title: 'Kungsleden' };

describe('emptyTripForm / tripFormFromTrip', () => {
  it('beginnt heute, ohne Ende, Aktivität und Packliste', () => {
    expect(emptyTripForm('2026-08-10')).toEqual({ title: '', location: '', description: '', startDate: '2026-08-10', endDate: null, activityType: null, loadoutId: null });
  });

  it('übernimmt eine vorgegebene Packliste', () => {
    expect(emptyTripForm('2026-08-10', 'l1').loadoutId).toBe('l1');
  });

  it('macht aus einer Tour Formularwerte und aus null leere Texte', () => {
    expect(tripFormFromTrip(trip({ location: 'Abisko', activity_type: 'hiking', loadout_id: 'l1', end_date: '2026-08-12' }))).toEqual({
      title: 'Kungsleden im August',
      location: 'Abisko',
      description: '',
      startDate: '2026-08-10',
      endDate: '2026-08-12',
      activityType: 'hiking',
      loadoutId: 'l1',
    });
  });
});

describe('isValidDateOnly', () => {
  it('akzeptiert nur echte Kalendertage', () => {
    expect(isValidDateOnly('2026-08-10')).toBe(true);
    expect(isValidDateOnly('2028-02-29')).toBe(true);
    expect(isValidDateOnly('2026-02-29')).toBe(false);
    expect(isValidDateOnly('2026-13-45')).toBe(false);
    expect(isValidDateOnly('10.08.2026')).toBe(false);
    expect(isValidDateOnly('')).toBe(false);
    expect(isValidDateOnly(null)).toBe(false);
  });
});

describe('parseTripForm', () => {
  it('trimmt Texte und macht leere Felder zu null', () => {
    const parsed = parseTripForm({ ...valid, title: '  Kungsleden  ', location: ' ', description: '', loadoutId: 'l1', activityType: 'hiking', endDate: '2026-08-17' });
    expect(parsed).toEqual({
      ok: true,
      input: { title: 'Kungsleden', location: null, description: null, startDate: '2026-08-10', endDate: '2026-08-17', activityType: 'hiking', loadoutId: 'l1' },
    });
  });

  it('verlangt einen Namen', () => {
    expect(parseTripForm({ ...valid, title: '   ' })).toEqual({ ok: false, errors: { title: 'titleRequired' } });
  });

  it('begrenzt Name, Ort und Beschreibung', () => {
    const parsed = parseTripForm({ ...valid, title: 'a'.repeat(201), location: 'b'.repeat(501), description: 'c'.repeat(2001) });
    expect(parsed).toEqual({ ok: false, errors: { title: 'titleTooLong', location: 'locationTooLong', description: 'descriptionTooLong' } });
    expect(parseTripForm({ ...valid, title: 'a'.repeat(200) }).ok).toBe(true);
  });

  it('prüft das Startdatum', () => {
    expect(parseTripForm({ ...valid, startDate: '2026-02-30' })).toEqual({ ok: false, errors: { startDate: 'startInvalid' } });
  });

  it('lehnt ein Ende vor dem Beginn ab, erlaubt aber denselben Tag', () => {
    expect(parseTripForm({ ...valid, endDate: '2026-08-09' })).toEqual({ ok: false, errors: { endDate: 'endBeforeStart' } });
    expect(parseTripForm({ ...valid, endDate: '2026-08-10' }).ok).toBe(true);
  });
});
