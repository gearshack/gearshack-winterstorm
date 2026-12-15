import { formatDate, formatPrice, formatWeight, parseDateOnly, parseDecimal, relativeTime, toDateOnly } from '../format';
import { cfImageUrl, resolveGearImage } from '../images';
import { entryUnit, gramsToUnit, unitToGrams } from '../units';

describe('formatWeight', () => {
  it('zeigt Gramm unter 1000 und wechselt danach auf kg', () => {
    expect(formatWeight(850, 'g', 'en')).toBe('850 g');
    expect(formatWeight(1250, 'g', 'en')).toBe('1.25 kg');
    expect(formatWeight(1250, 'g', 'de')).toBe('1,25 kg');
  });

  it('zeigt bei kg immer Kilogramm', () => {
    expect(formatWeight(400, 'kg', 'en')).toBe('0.4 kg');
  });

  it('rechnet in Unzen und Pfund um', () => {
    expect(formatWeight(283.5, 'oz', 'en')).toBe('10 oz');
    expect(formatWeight(907.18474, 'lb', 'en')).toBe('2 lb');
  });

  it('zeigt einen Strich ohne Wert', () => {
    expect(formatWeight(null, 'g', 'en')).toBe('–');
    expect(formatWeight(undefined, 'oz', 'en')).toBe('–');
    expect(formatWeight(Number.NaN, 'g', 'en')).toBe('–');
  });
});

describe('Einheiten', () => {
  it('rechnet hin und zurück ohne Drift über ganze Gramm', () => {
    for (const grams of [1, 28, 250, 1234, 9999]) {
      expect(unitToGrams(gramsToUnit(grams, 'oz'), 'oz')).toBe(grams);
      expect(unitToGrams(gramsToUnit(grams, 'lb'), 'lb')).toBe(grams);
    }
  });

  it('kg wird als g erfasst', () => {
    expect(entryUnit('kg')).toBe('g');
    expect(entryUnit('oz')).toBe('oz');
  });

  it('rundet Eingaben auf ganze Gramm', () => {
    expect(unitToGrams(1.5, 'kg')).toBe(1500);
    expect(unitToGrams(10, 'oz')).toBe(283);
  });
});

describe('formatPrice', () => {
  it('formatiert mit Währung in der Landesschreibweise', () => {
    expect(formatPrice(129.9, 'EUR', 'en')).toBe('€129.90');
    expect(formatPrice(129.9, 'eur', 'de').replace(/\s/g, ' ')).toBe('129,90 €');
  });

  it('fällt bei ungültiger Währung auf die reine Zahl zurück', () => {
    expect(formatPrice(5, 'euro!', 'en')).toBe('5');
    expect(formatPrice(5, null, 'en')).toBe('5');
    expect(formatPrice(null, 'EUR', 'en')).toBe('–');
  });
});

describe('Datum', () => {
  it('verschiebt reine Datumswerte nicht durch die Zeitzone', () => {
    const date = parseDateOnly('2026-03-01');
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 2, 1]);
    expect(toDateOnly(date)).toBe('2026-03-01');
  });

  it('formatiert und toleriert ungültige Werte', () => {
    expect(formatDate('2026-03-01', 'en')).toContain('2026');
    expect(formatDate('kein datum', 'en')).toBe('–');
    expect(formatDate(null, 'en')).toBe('–');
  });
});

describe('parseDecimal', () => {
  it.each([
    ['1,5', 1.5],
    ['1.5', 1.5],
    [' 12 ', 12],
    ['0,25', 0.25],
    ['1 000', 1000],
  ])('liest %s', (input, expected) => {
    expect(parseDecimal(input)).toBe(expected);
  });

  it.each(['', '   ', 'abc', '1,2,3', '--1'])('lehnt %j ab', (input) => {
    expect(parseDecimal(input)).toBeNull();
  });
});

describe('Bilder', () => {
  it('baut Cloudflare-URLs nur mit ID und Account-Hash', () => {
    expect(cfImageUrl('abc', 'card', 'hash')).toBe('https://imagedelivery.net/hash/abc/card');
    expect(cfImageUrl(null, 'card', 'hash')).toBeNull();
    expect(cfImageUrl('abc', 'card', '')).toBeNull();
  });

  it('bevorzugt das Cloudflare-Foto vor Freisteller und externer URL', () => {
    const base = { primaryImageCfId: null, nobgCfImageId: null, primaryImageUrl: 'https://x/y.jpg' };
    expect(resolveGearImage(base, 'card', 'h')).toBe('https://x/y.jpg');
    expect(resolveGearImage({ ...base, nobgCfImageId: 'n' }, 'card', 'h')).toBe('https://imagedelivery.net/h/n/card');
    expect(resolveGearImage({ ...base, nobgCfImageId: 'n', primaryImageCfId: 'p' }, 'card', 'h')).toBe(
      'https://imagedelivery.net/h/p/card',
    );
  });
});

describe('relativeTime', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  it('nennt weniger als eine Minute "gerade eben"', () => {
    expect(relativeTime(ago(0), now)).toEqual({ unit: 'now' });
    expect(relativeTime(ago(59_000), now)).toEqual({ unit: 'now' });
  });

  it('zählt Minuten, Stunden und Tage, jeweils abgerundet', () => {
    expect(relativeTime(ago(minute), now)).toEqual({ unit: 'minutes', amount: 1 });
    expect(relativeTime(ago(59 * minute + 59_000), now)).toEqual({ unit: 'minutes', amount: 59 });
    expect(relativeTime(ago(hour), now)).toEqual({ unit: 'hours', amount: 1 });
    expect(relativeTime(ago(23 * hour + 59 * minute), now)).toEqual({ unit: 'hours', amount: 23 });
    expect(relativeTime(ago(day), now)).toEqual({ unit: 'days', amount: 1 });
    expect(relativeTime(ago(6 * day + 23 * hour), now)).toEqual({ unit: 'days', amount: 6 });
  });

  it('verlangt ab sieben Tagen das Datum', () => {
    expect(relativeTime(ago(7 * day), now)).toEqual({ unit: 'date' });
    expect(relativeTime(ago(400 * day), now)).toEqual({ unit: 'date' });
  });

  it('behandelt Zeitstempel in der Zukunft als "gerade eben" und unlesbare als fehlend', () => {
    expect(relativeTime(new Date(now.getTime() + 5 * minute).toISOString(), now)).toEqual({ unit: 'now' });
    expect(relativeTime('kaputt', now)).toBeNull();
  });
});
