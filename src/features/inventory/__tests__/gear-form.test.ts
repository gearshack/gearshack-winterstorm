import { emptyGearForm, gearFormFromItem, isHttpUrl, parseGearForm } from '../gear-form';
import { mapGearItemRow } from '../gear-item';

const valid = { ...emptyGearForm('EUR'), name: 'Zelt', weight: '850' };

describe('parseGearForm', () => {
  it('übernimmt gültige Eingaben und räumt Leerzeichen auf', () => {
    const result = parseGearForm({ ...valid, name: '  Zelt  ', brand: ' NEMO ', notes: '   ', pricePaid: '129,90', quantity: '2' }, 'g');
    expect(result).toMatchObject({
      ok: true,
      input: { name: 'Zelt', brand: 'NEMO', notes: null, pricePaid: 129.9, quantity: 2, weightGrams: 850, weightDisplayUnit: 'g' },
    });
  });

  it('rechnet Unzen in Gramm um und speichert die Einheit', () => {
    const result = parseGearForm({ ...valid, weight: '10' }, 'oz');
    expect(result).toMatchObject({ ok: true, input: { weightGrams: 283, weightDisplayUnit: 'oz' } });
  });

  it('erfasst bei kg-Einstellung in Gramm', () => {
    expect(parseGearForm({ ...valid, weight: '1250' }, 'kg')).toMatchObject({ ok: true, input: { weightGrams: 1250, weightDisplayUnit: 'g' } });
  });

  it('lässt leeres Gewicht und leeren Preis als null zu', () => {
    expect(parseGearForm({ ...valid, weight: '', pricePaid: '' }, 'g')).toMatchObject({ ok: true, input: { weightGrams: null, pricePaid: null } });
  });

  it('meldet alle Fehler auf einmal mit Codes', () => {
    const result = parseGearForm(
      { ...valid, name: ' ', weight: 'abc', pricePaid: '-1', quantity: '0', volumeLiters: 'x', productUrl: 'ftp://x' },
      'g',
    );
    expect(result).toEqual({
      ok: false,
      errors: {
        name: 'nameRequired',
        weight: 'weightInvalid',
        pricePaid: 'priceInvalid',
        quantity: 'quantityInvalid',
        volumeLiters: 'volumeInvalid',
        productUrl: 'urlInvalid',
      },
    });
  });

  it('begrenzt Namen und Gewicht', () => {
    expect(parseGearForm({ ...valid, name: 'x'.repeat(201) }, 'g')).toMatchObject({ ok: false, errors: { name: 'nameTooLong' } });
    expect(parseGearForm({ ...valid, weight: '2000000' }, 'g')).toMatchObject({ ok: false, errors: { weight: 'weightTooLarge' } });
  });

  it('lehnt Mengen mit Nachkommastellen ab', () => {
    expect(parseGearForm({ ...valid, quantity: '1.5' }, 'g')).toMatchObject({ ok: false, errors: { quantity: 'quantityInvalid' } });
  });

  it('verwirft ungültige Währungscodes', () => {
    expect(parseGearForm({ ...valid, currency: 'euro' }, 'g')).toMatchObject({ ok: true, input: { currency: null } });
    expect(parseGearForm({ ...valid, currency: 'usd' }, 'g')).toMatchObject({ ok: true, input: { currency: 'USD' } });
  });
});

describe('gearFormFromItem', () => {
  it('zeigt das Gewicht in der Einheit des Nutzers und wandelt zurück ohne Drift', () => {
    const item = mapGearItemRow({ id: 'a', name: 'Schlafsack', weight_grams: 907, weight_display_unit: 'g', quantity: 1, price_paid: 199.5 })!;
    const form = gearFormFromItem(item, 'oz');
    expect(form.weight).toBe('31.99');
    expect(form.pricePaid).toBe('199.5');
    expect(parseGearForm(form, 'oz')).toMatchObject({ ok: true, input: { weightGrams: 907 } });
  });

  it('nimmt die tiefste gesetzte Kategorie als Auswahl', () => {
    const item = mapGearItemRow({ id: 'a', name: 'x', category_id: 'c1', subcategory_id: 'c2', product_type_id: null })!;
    expect(gearFormFromItem(item, 'g').classificationId).toBe('c2');
  });
});

describe('isHttpUrl', () => {
  it.each([
    ['https://example.com/a', true],
    ['http://example.com', true],
    ['javascript:alert(1)', false],
    ['example.com', false],
  ])('%s', (value, expected) => {
    expect(isHttpUrl(value)).toBe(expected);
  });
});
