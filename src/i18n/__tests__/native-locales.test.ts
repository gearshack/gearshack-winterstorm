import de from '../native/de.json';
import en from '../native/en.json';
import es from '../native/es.json';
import fr from '../native/fr.json';
import itLocale from '../native/it.json';

const locales = { en, de, es, fr, it: itLocale } as Record<string, { ios: Record<string, string> }>;

describe('Berechtigungstexte (Info.plist)', () => {
  it.each(Object.keys(locales))('%s hat dieselben Schlüssel wie en, alle nicht leer', (locale) => {
    expect(Object.keys(locales[locale].ios).sort()).toEqual(Object.keys(en.ios).sort());
    for (const text of Object.values(locales[locale].ios)) expect(text.trim()).not.toBe('');
  });
});
