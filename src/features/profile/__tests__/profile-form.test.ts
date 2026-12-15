import { parseProfileForm, profileFormFromProfile } from '../profile-form';

const valid = { displayName: 'Jyn Berg', trailName: '', bio: '' };

describe('profileFormFromProfile', () => {
  it('übernimmt die Felder und ersetzt fehlende durch leere Texte', () => {
    expect(profileFormFromProfile({ displayName: 'Jyn', trailName: 'Moos', bio: 'Hallo' })).toEqual({ displayName: 'Jyn', trailName: 'Moos', bio: 'Hallo' });
    expect(profileFormFromProfile({ displayName: null, trailName: null, bio: null })).toEqual({ displayName: '', trailName: '', bio: '' });
    expect(profileFormFromProfile(undefined)).toEqual({ displayName: '', trailName: '', bio: '' });
  });
});

describe('parseProfileForm', () => {
  it('speichert leeren Spitznamen und leere Beschreibung als "nicht gesetzt"', () => {
    expect(parseProfileForm({ ...valid, trailName: '   ', bio: '\n' })).toEqual({ ok: true, changes: { display_name: 'Jyn Berg', trail_name: null, bio: null } });
  });

  it('schneidet Leerraum ab', () => {
    expect(parseProfileForm({ displayName: '  Jyn  ', trailName: ' Moos ', bio: ' Hallo ' })).toEqual({ ok: true, changes: { display_name: 'Jyn', trail_name: 'Moos', bio: 'Hallo' } });
  });

  it('verlangt einen Anzeigenamen mit 2 bis 50 Zeichen', () => {
    expect(parseProfileForm({ ...valid, displayName: '' })).toEqual({ ok: false, errors: { displayName: 'tooShort' } });
    expect(parseProfileForm({ ...valid, displayName: 'J' })).toEqual({ ok: false, errors: { displayName: 'tooShort' } });
    expect(parseProfileForm({ ...valid, displayName: 'Jy' }).ok).toBe(true);
    expect(parseProfileForm({ ...valid, displayName: 'a'.repeat(50) }).ok).toBe(true);
    expect(parseProfileForm({ ...valid, displayName: 'a'.repeat(51) })).toEqual({ ok: false, errors: { displayName: 'tooLong' } });
  });

  it('erlaubt den Spitznamen leer, sonst 2 bis 30 Zeichen', () => {
    expect(parseProfileForm({ ...valid, trailName: 'M' })).toEqual({ ok: false, errors: { trailName: 'tooShort' } });
    expect(parseProfileForm({ ...valid, trailName: 'a'.repeat(30) }).ok).toBe(true);
    expect(parseProfileForm({ ...valid, trailName: 'a'.repeat(31) })).toEqual({ ok: false, errors: { trailName: 'tooLong' } });
  });

  it('erlaubt höchstens 500 Zeichen Beschreibung und zählt Emojis einfach', () => {
    expect(parseProfileForm({ ...valid, bio: '🏔'.repeat(500) }).ok).toBe(true);
    expect(parseProfileForm({ ...valid, bio: 'a'.repeat(501) })).toEqual({ ok: false, errors: { bio: 'tooLong' } });
  });

  it('meldet mehrere Fehler zugleich', () => {
    expect(parseProfileForm({ displayName: '', trailName: 'x', bio: 'a'.repeat(501) })).toEqual({ ok: false, errors: { displayName: 'tooShort', trailName: 'tooShort', bio: 'tooLong' } });
  });
});
