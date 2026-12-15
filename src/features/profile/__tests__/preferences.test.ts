import { CURRENCIES, currencyChoices } from '../preferences';

describe('currencyChoices', () => {
  it('bietet die gängigen Währungen an', () => {
    expect(currencyChoices('EUR')).toEqual([...CURRENCIES]);
  });

  it('stellt eine Währung voran, die der Nutzer schon hat, aber nicht in der Liste steht', () => {
    expect(currencyChoices('huf')).toEqual(['HUF', ...CURRENCIES]);
  });

  it('kommt mit leerem Wert zurecht', () => {
    expect(currencyChoices('  ')).toEqual([...CURRENCIES]);
  });
});
