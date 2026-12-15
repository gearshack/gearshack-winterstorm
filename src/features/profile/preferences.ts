/** Währungen zur Auswahl (ISO 4217). Das Profil im Web nimmt jeden dreibuchstabigen Code; die App bietet die gängigen an. */
export const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'CAD', 'AUD', 'NZD', 'JPY'] as const;

/** Auswahlliste; eine Währung, die der Nutzer schon hat (z. B. im Web gesetzt), aber nicht in der Liste steht, bleibt wählbar. */
export function currencyChoices(current: string): string[] {
  const known: string[] = [...CURRENCIES];
  const code = current.trim().toUpperCase();
  return code && !known.includes(code) ? [code, ...known] : known;
}
