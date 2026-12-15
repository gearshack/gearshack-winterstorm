import { fitWithin, MAX_IMAGE_EDGE } from '../photo-upload';

describe('fitWithin', () => {
  it('verkleinert große Bilder proportional auf die längste Kante', () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: MAX_IMAGE_EDGE, height: 1200 });
    expect(fitWithin(3024, 4032)).toEqual({ width: 1200, height: MAX_IMAGE_EDGE });
  });

  it('lässt kleine Bilder unverändert (null = nicht skalieren)', () => {
    expect(fitWithin(1200, 800)).toBeNull();
    expect(fitWithin(MAX_IMAGE_EDGE, 100)).toBeNull();
  });

  it('übersteht ungültige Maße', () => {
    expect(fitWithin(0, 0)).toBeNull();
    expect(fitWithin(Number.NaN, 100)).toBeNull();
    expect(fitWithin(-5, 4000)).toBeNull();
  });
});
