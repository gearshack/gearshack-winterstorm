import { fallbackActivityName, isKnownActivitySlug, parseActivityTypes } from '../activities';

describe('parseActivityTypes', () => {
  it('sortiert nach Anzeigereihenfolge und überspringt kaputte Zeilen', () => {
    const types = parseActivityTypes([
      { slug: 'camping', name_en: 'Camping', name_de: 'Camping', display_order: 20 },
      { slug: 'hiking', name_en: 'Hiking', name_de: 'Wandern', display_order: 10 },
      { kaputt: true },
    ]);
    expect(types.map((type) => type.slug)).toEqual(['hiking', 'camping']);
  });

  it('füllt fehlende Namen mit dem Slug auf', () => {
    expect(parseActivityTypes([{ slug: 'sup', name_en: '', name_de: '' }])[0]).toMatchObject({ nameEn: 'sup', nameDe: 'sup' });
  });
});

describe('Aktivitätsnamen', () => {
  const types = parseActivityTypes([{ slug: 'sup', name_en: 'Paddle boarding', name_de: 'Stand-up-Paddling', display_order: 1 }]);

  it('erkennt übersetzte Slugs', () => {
    expect(isKnownActivitySlug('hiking')).toBe(true);
    expect(isKnownActivitySlug('sup')).toBe(false);
  });

  it('nimmt für neue Aktivitäten den deutschen oder englischen Namen aus der Datenbank', () => {
    expect(fallbackActivityName('sup', types, 'de')).toBe('Stand-up-Paddling');
    expect(fallbackActivityName('sup', types, 'fr')).toBe('Paddle boarding');
    expect(fallbackActivityName('unbekannt_art', types, 'en')).toBe('unbekannt art');
  });
});
