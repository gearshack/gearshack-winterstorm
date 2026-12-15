import { emptyLoadoutForm, loadoutFormFromLoadout, parseLoadoutForm } from '../loadout-form';
import { loadout } from '@/test/loadout-fixtures';

describe('parseLoadoutForm', () => {
  it('verlangt einen Namen', () => {
    expect(parseLoadoutForm({ ...emptyLoadoutForm(), name: '   ' })).toEqual({ ok: false, errors: { name: 'nameRequired' } });
  });

  it('begrenzt Name und Beschreibung', () => {
    const result = parseLoadoutForm({ ...emptyLoadoutForm(), name: 'x'.repeat(121), description: 'y'.repeat(2001) });
    expect(result).toEqual({ ok: false, errors: { name: 'nameTooLong', description: 'descriptionTooLong' } });
  });

  it('bereinigt Eingaben und ordnet Jahreszeiten wie im Jahr', () => {
    const result = parseLoadoutForm({
      name: '  Alpen  ',
      description: '   ',
      tripDate: '2026-08-01',
      activityTypes: ['hiking', 'hiking', 'camping'],
      seasons: ['winter', 'spring'],
    });
    expect(result).toEqual({
      ok: true,
      input: { name: 'Alpen', description: null, tripDate: '2026-08-01', activityTypes: ['hiking', 'camping'], seasons: ['spring', 'winter'] },
    });
  });

  it('wirft ein unbrauchbares Datum weg, statt es zu speichern', () => {
    const result = parseLoadoutForm({ ...emptyLoadoutForm(), name: 'A', tripDate: '2026-13-45' });
    expect(result.ok && result.input.tripDate).toBeNull();
  });
});

describe('loadoutFormFromLoadout', () => {
  it('übernimmt die Werte einer Packliste als Text', () => {
    const form = loadoutFormFromLoadout(loadout({ name: 'A', description: null, trip_date: '2026-08-01', activity_types: ['hiking'], seasons: ['summer'] }));
    expect(form).toEqual({ name: 'A', description: '', tripDate: '2026-08-01', activityTypes: ['hiking'], seasons: ['summer'] });
  });
});
