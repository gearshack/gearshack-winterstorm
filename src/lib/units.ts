/** Gewichtseinheiten, die das Profil (`preferred_weight_unit`) kennt. */
export type WeightDisplayUnit = 'g' | 'kg' | 'oz' | 'lb';

/** Einheiten, die an einem Ausrüstungsteil gespeichert werden (Enum `weight_unit`). */
export type GearWeightUnit = 'g' | 'oz' | 'lb';

export const GRAMS_PER_OUNCE = 28.349523125;
export const GRAMS_PER_POUND = 453.59237;

export function isWeightDisplayUnit(value: unknown): value is WeightDisplayUnit {
  return value === 'g' || value === 'kg' || value === 'oz' || value === 'lb';
}

/** Rechnet Gramm in die Einheit um. Für 'kg' kommen Kilogramm heraus. */
export function gramsToUnit(grams: number, unit: WeightDisplayUnit): number {
  switch (unit) {
    case 'g':
      return grams;
    case 'kg':
      return grams / 1000;
    case 'oz':
      return grams / GRAMS_PER_OUNCE;
    case 'lb':
      return grams / GRAMS_PER_POUND;
  }
}

/** Rechnet einen Wert in der Einheit in ganze Gramm um (die Datenbank speichert Integer-Gramm). */
export function unitToGrams(value: number, unit: WeightDisplayUnit): number {
  switch (unit) {
    case 'g':
      return Math.round(value);
    case 'kg':
      return Math.round(value * 1000);
    case 'oz':
      return Math.round(value * GRAMS_PER_OUNCE);
    case 'lb':
      return Math.round(value * GRAMS_PER_POUND);
  }
}

/** Die Einheit, in der ein Gewicht bei einer Nutzereinstellung eingegeben wird: kg wird als g erfasst. */
export function entryUnit(unit: WeightDisplayUnit): GearWeightUnit {
  return unit === 'kg' ? 'g' : unit;
}
