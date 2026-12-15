import { gearItemImage, gearItemToInput, mapGearItemRow, mapGearItemRows, toGearItemRow } from '../gear-item';

const baseRow = {
  id: 'g1',
  name: 'Hornet 2P',
  brand: 'NEMO',
  weight_grams: 850,
  weight_display_unit: 'g',
  condition: 'used',
  status: 'own',
  quantity: 2,
  is_favourite: true,
  created_at: '2026-01-02T10:00:00Z',
  updated_at: '2026-01-03T10:00:00Z',
};

describe('mapGearItemRow', () => {
  it('wandelt eine Zeile in ein GearItem und setzt fehlende Felder auf null', () => {
    const item = mapGearItemRow(baseRow)!;
    expect(item).toMatchObject({
      id: 'g1',
      name: 'Hornet 2P',
      brand: 'NEMO',
      weightGrams: 850,
      quantity: 2,
      isFavourite: true,
      description: null,
      pricePaid: null,
      nobgCfImageId: null,
    });
  });

  it('übersteht unbekannte Enum-Werte und kaputte Mengen', () => {
    const item = mapGearItemRow({ ...baseRow, status: 'borrowed', condition: 'mint', weight_display_unit: 'stone', quantity: 0 })!;
    expect(item.status).toBe('own');
    expect(item.condition).toBe('new');
    expect(item.weightDisplayUnit).toBe('g');
    expect(item.quantity).toBe(1);
  });

  it('liest die ID des freigestellten Cloudflare-Bilds', () => {
    expect(mapGearItemRow({ ...baseRow, nobg_cf_images: { default: { cfId: 'abc' } } })!.nobgCfImageId).toBe('abc');
    expect(mapGearItemRow({ ...baseRow, nobg_cf_images: { kaputt: true } })!.nobgCfImageId).toBeNull();
  });

  it('verwirft Zeilen ohne ID oder Namen, ohne die anderen zu verlieren', () => {
    expect(mapGearItemRow({ ...baseRow, name: null })).toBeNull();
    expect(mapGearItemRows([baseRow, { id: 'x' }, null, { ...baseRow, id: 'g2' }]).map((i) => i.id)).toEqual(['g1', 'g2']);
  });
});

describe('Schreiben', () => {
  it('übersetzt nur gesetzte Felder in Spaltennamen', () => {
    expect(toGearItemRow({ name: 'A', modelNumber: null, isFavourite: false })).toEqual({
      name: 'A',
      model_number: null,
      is_favourite: false,
    });
    expect(toGearItemRow({})).toEqual({});
  });

  it('gearItemToInput und toGearItemRow decken dieselben Felder ab', () => {
    const item = mapGearItemRow(baseRow)!;
    const row = toGearItemRow(gearItemToInput(item));
    expect(Object.keys(row)).toHaveLength(Object.keys(gearItemToInput(item)).length);
    expect(row.weight_grams).toBe(850);
  });
});

describe('gearItemImage', () => {
  it('fällt auf die externe URL zurück, wenn kein Cloudflare-Bild da ist', () => {
    const item = mapGearItemRow({ ...baseRow, primary_image_url: 'https://cdn.example/a.jpg' })!;
    expect(gearItemImage(item)).toBe('https://cdn.example/a.jpg');
    expect(gearItemImage(mapGearItemRow(baseRow)!)).toBeNull();
  });
});
