import de from '../locales/de.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import itLocale from '../locales/it.json';
import { resolveLocale } from '../index';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') result[path] = value;
    else Object.assign(result, flatten(value, path));
  }
  return result;
}

const placeholders = (text: string) => [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort();

const reference = flatten(en as Tree);
const others = { de, es, fr, it: itLocale } as Record<string, Tree>;

describe('Übersetzungen', () => {
  it.each(Object.keys(others))('%s hat genau die Schlüssel von en', (locale) => {
    const keys = Object.keys(flatten(others[locale])).sort();
    expect(keys).toEqual(Object.keys(reference).sort());
  });

  it.each(Object.keys(others))('%s hat keine leeren Texte', (locale) => {
    for (const [key, text] of Object.entries(flatten(others[locale]))) {
      expect({ key, empty: text.trim() === '' }).toEqual({ key, empty: false });
    }
  });

  it.each(Object.keys(others))('%s nutzt dieselben {{Platzhalter}} wie en', (locale) => {
    const translated = flatten(others[locale]);
    for (const [key, text] of Object.entries(reference)) {
      expect({ key, vars: placeholders(translated[key]) }).toEqual({ key, vars: placeholders(text) });
    }
  });

  it('enthält keine ICU-Platzhalter ({email}) aus der Web-App', () => {
    for (const tree of [en, ...Object.values(others)] as Tree[]) {
      for (const [key, text] of Object.entries(flatten(tree))) {
        expect({ key, icu: /(?<!{){\w+}(?!})/.test(text) }).toEqual({ key, icu: false });
      }
    }
  });
});

describe('resolveLocale', () => {
  it('nimmt die erste unterstützte Gerätesprache', () => {
    expect(resolveLocale(['pl', 'it-IT', 'de'])).toBe('it');
  });

  it('ignoriert Groß-/Kleinschreibung und Regionen', () => {
    expect(resolveLocale(['DE-at'])).toBe('de');
  });

  it('fällt auf Englisch zurück', () => {
    expect(resolveLocale(['ja', null, undefined])).toBe('en');
    expect(resolveLocale([])).toBe('en');
  });
});
