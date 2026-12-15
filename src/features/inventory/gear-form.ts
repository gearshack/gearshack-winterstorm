import { parseDecimal, parseDateOnly, toDateOnly } from '@/lib/format';
import { entryUnit, gramsToUnit, unitToGrams, type WeightDisplayUnit } from '@/lib/units';

import {
  GEAR_CONDITIONS,
  GEAR_STATUSES,
  type GearCondition,
  type GearItem,
  type GearItemInput,
  type GearStatus,
} from './gear-item';

/** Eingabewerte des Formulars. Alles ist Text, wie es aus den Feldern kommt. */
export interface GearFormValues {
  name: string;
  brand: string;
  modelNumber: string;
  classificationId: string | null;
  weight: string;
  pricePaid: string;
  currency: string;
  purchaseDate: string | null;
  retailer: string;
  productUrl: string;
  size: string;
  color: string;
  volumeLiters: string;
  materials: string;
  description: string;
  notes: string;
  quantity: string;
  condition: GearCondition;
  status: GearStatus;
  isFavourite: boolean;
  primaryImageCfId: string | null;
}

/** Schlüssel für Fehlertexte (`inventory.form.errors.<code>`). */
export type GearFormErrorCode =
  | 'nameRequired'
  | 'nameTooLong'
  | 'weightInvalid'
  | 'weightTooLarge'
  | 'priceInvalid'
  | 'quantityInvalid'
  | 'volumeInvalid'
  | 'urlInvalid';

export type GearFormErrors = Partial<Record<keyof GearFormValues, GearFormErrorCode>>;

export const NAME_MAX_LENGTH = 200;
export const MAX_WEIGHT_GRAMS = 1_000_000;
export const MAX_QUANTITY = 999;

export function emptyGearForm(currency: string): GearFormValues {
  return {
    name: '',
    brand: '',
    modelNumber: '',
    classificationId: null,
    weight: '',
    pricePaid: '',
    currency,
    purchaseDate: null,
    retailer: '',
    productUrl: '',
    size: '',
    color: '',
    volumeLiters: '',
    materials: '',
    description: '',
    notes: '',
    quantity: '1',
    condition: 'new',
    status: 'own',
    isFavourite: false,
    primaryImageCfId: null,
  };
}

function trimmedOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** Formatiert eine Zahl für ein Eingabefeld ohne Tausendertrenner und ohne unnötige Nachkommastellen. */
function toFieldNumber(value: number, maxDecimals: number): string {
  return String(Number(value.toFixed(maxDecimals)));
}

/** Füllt das Formular aus einem vorhandenen Teil. Gewicht erscheint in der Einheit des Nutzers. */
export function gearFormFromItem(item: GearItem, weightUnit: WeightDisplayUnit): GearFormValues {
  const unit = entryUnit(weightUnit);
  return {
    name: item.name,
    brand: item.brand ?? '',
    modelNumber: item.modelNumber ?? '',
    classificationId: item.productTypeId ?? item.subcategoryId ?? item.categoryId,
    weight: item.weightGrams === null ? '' : toFieldNumber(gramsToUnit(item.weightGrams, unit), unit === 'g' ? 0 : 2),
    pricePaid: item.pricePaid === null ? '' : toFieldNumber(item.pricePaid, 2),
    currency: item.currency ?? 'EUR',
    purchaseDate: item.purchaseDate,
    retailer: item.retailer ?? '',
    productUrl: item.productUrl ?? '',
    size: item.size ?? '',
    color: item.color ?? '',
    volumeLiters: item.volumeLiters === null ? '' : toFieldNumber(item.volumeLiters, 2),
    materials: item.materials ?? '',
    description: item.description ?? '',
    notes: item.notes ?? '',
    quantity: String(item.quantity),
    condition: item.condition,
    status: item.status,
    isFavourite: item.isFavourite,
    primaryImageCfId: item.primaryImageCfId,
  };
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Datum für das Feld, oder null bei ungültigem Wert. */
export function safeDateOnly(value: string | null): Date | null {
  if (!value) return null;
  const date = parseDateOnly(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export type ParsedGearForm =
  | { ok: true; input: Omit<GearItemInput, 'categoryId' | 'subcategoryId' | 'productTypeId'> }
  | { ok: false; errors: GearFormErrors };

/**
 * Prüft die Eingaben und wandelt sie in Datenbankwerte. Die Kategorie-Spalten setzt der Aufrufer
 * aus `classificationId` (braucht den Kategoriebaum).
 */
export function parseGearForm(values: GearFormValues, weightUnit: WeightDisplayUnit): ParsedGearForm {
  const errors: GearFormErrors = {};
  const unit = entryUnit(weightUnit);

  const name = values.name.trim();
  if (name === '') errors.name = 'nameRequired';
  else if (name.length > NAME_MAX_LENGTH) errors.name = 'nameTooLong';

  let weightGrams: number | null = null;
  if (values.weight.trim() !== '') {
    const parsed = parseDecimal(values.weight);
    if (parsed === null || parsed < 0) errors.weight = 'weightInvalid';
    else {
      weightGrams = unitToGrams(parsed, unit);
      if (weightGrams > MAX_WEIGHT_GRAMS) errors.weight = 'weightTooLarge';
    }
  }

  let pricePaid: number | null = null;
  if (values.pricePaid.trim() !== '') {
    const parsed = parseDecimal(values.pricePaid);
    if (parsed === null || parsed < 0 || parsed > 10_000_000) errors.pricePaid = 'priceInvalid';
    else pricePaid = Math.round(parsed * 100) / 100;
  }

  let volumeLiters: number | null = null;
  if (values.volumeLiters.trim() !== '') {
    const parsed = parseDecimal(values.volumeLiters);
    if (parsed === null || parsed < 0 || parsed > 10_000) errors.volumeLiters = 'volumeInvalid';
    else volumeLiters = parsed;
  }

  const quantity = Number(values.quantity.trim());
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) errors.quantity = 'quantityInvalid';

  const productUrl = trimmedOrNull(values.productUrl);
  if (productUrl !== null && !isHttpUrl(productUrl)) errors.productUrl = 'urlInvalid';

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const currency = values.currency.trim().toUpperCase();
  return {
    ok: true,
    input: {
      name,
      brand: trimmedOrNull(values.brand),
      description: trimmedOrNull(values.description),
      modelNumber: trimmedOrNull(values.modelNumber),
      productUrl,
      weightGrams,
      weightDisplayUnit: unit,
      pricePaid,
      currency: /^[A-Z]{3}$/.test(currency) ? currency : null,
      purchaseDate: values.purchaseDate,
      retailer: trimmedOrNull(values.retailer),
      primaryImageCfId: values.primaryImageCfId,
      condition: GEAR_CONDITIONS.includes(values.condition) ? values.condition : 'new',
      status: GEAR_STATUSES.includes(values.status) ? values.status : 'own',
      notes: trimmedOrNull(values.notes),
      quantity,
      isFavourite: values.isFavourite,
      size: trimmedOrNull(values.size),
      color: trimmedOrNull(values.color),
      volumeLiters,
      materials: trimmedOrNull(values.materials),
    },
  };
}

export { toDateOnly };
