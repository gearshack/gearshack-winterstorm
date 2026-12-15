import { z } from 'zod';

import { resolveGearImage, type CfVariant } from '@/lib/images';
import type { GearWeightUnit } from '@/lib/units';

export const GEAR_STATUSES = ['own', 'wishlist', 'lent', 'sold', 'retired'] as const;
export type GearStatus = (typeof GEAR_STATUSES)[number];

export const GEAR_CONDITIONS = ['new', 'used', 'worn'] as const;
export type GearCondition = (typeof GEAR_CONDITIONS)[number];

/** Spalten, die die App von gear_items liest (nicht `*`: die Tabelle hat über 70 Spalten). */
export const GEAR_ITEM_COLUMNS = [
  'id',
  'name',
  'brand',
  'description',
  'model_number',
  'product_url',
  'category_id',
  'subcategory_id',
  'product_type_id',
  'weight_grams',
  'weight_display_unit',
  'price_paid',
  'currency',
  'purchase_date',
  'retailer',
  'primary_image_url',
  'primary_image_cf_id',
  'nobg_cf_images',
  'condition',
  'status',
  'notes',
  'quantity',
  'is_favourite',
  'size',
  'color',
  'volume_liters',
  'materials',
  'created_at',
  'updated_at',
].join(', ');

export interface GearItem {
  id: string;
  name: string;
  brand: string | null;
  description: string | null;
  modelNumber: string | null;
  productUrl: string | null;
  categoryId: string | null;
  subcategoryId: string | null;
  productTypeId: string | null;
  weightGrams: number | null;
  weightDisplayUnit: GearWeightUnit;
  pricePaid: number | null;
  currency: string | null;
  purchaseDate: string | null;
  retailer: string | null;
  primaryImageUrl: string | null;
  primaryImageCfId: string | null;
  nobgCfImageId: string | null;
  condition: GearCondition;
  status: GearStatus;
  notes: string | null;
  quantity: number;
  isFavourite: boolean;
  size: string | null;
  color: string | null;
  volumeLiters: number | null;
  materials: string | null;
  createdAt: string;
  updatedAt: string;
}

const text = z.string().nullish().transform((value) => value ?? null);
const num = z.number().nullish().transform((value) => value ?? null);

const rowSchema = z.object({
  id: z.string(),
  name: z.string(),
  brand: text,
  description: text,
  model_number: text,
  product_url: text,
  category_id: text,
  subcategory_id: text,
  product_type_id: text,
  weight_grams: num,
  // Unbekannte Werte aus der Datenbank sollen nie die ganze Liste unlesbar machen.
  weight_display_unit: z.enum(['g', 'oz', 'lb']).catch('g'),
  price_paid: num,
  currency: text,
  purchase_date: text,
  retailer: text,
  primary_image_url: text,
  primary_image_cf_id: text,
  nobg_cf_images: z
    .object({ default: z.object({ cfId: z.string() }).optional() })
    .nullish()
    .catch(null),
  condition: z.enum(GEAR_CONDITIONS).catch('new'),
  status: z.enum(GEAR_STATUSES).catch('own'),
  notes: text,
  quantity: z.number().int().min(1).catch(1),
  is_favourite: z.boolean().catch(false),
  size: text,
  color: text,
  volume_liters: num,
  materials: text,
  created_at: z.string().catch(''),
  updated_at: z.string().catch(''),
});

/** Wandelt eine Datenbankzeile in ein GearItem. Unbrauchbare Zeilen ergeben null. */
export function mapGearItemRow(row: unknown): GearItem | null {
  const parsed = rowSchema.safeParse(row);
  if (!parsed.success) return null;
  const r = parsed.data;
  return {
    id: r.id,
    name: r.name,
    brand: r.brand,
    description: r.description,
    modelNumber: r.model_number,
    productUrl: r.product_url,
    categoryId: r.category_id,
    subcategoryId: r.subcategory_id,
    productTypeId: r.product_type_id,
    weightGrams: r.weight_grams,
    weightDisplayUnit: r.weight_display_unit,
    pricePaid: r.price_paid,
    currency: r.currency,
    purchaseDate: r.purchase_date,
    retailer: r.retailer,
    primaryImageUrl: r.primary_image_url,
    primaryImageCfId: r.primary_image_cf_id,
    nobgCfImageId: r.nobg_cf_images?.default?.cfId ?? null,
    condition: r.condition,
    status: r.status,
    notes: r.notes,
    quantity: r.quantity,
    isFavourite: r.is_favourite,
    size: r.size,
    color: r.color,
    volumeLiters: r.volume_liters,
    materials: r.materials,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function mapGearItemRows(rows: unknown[]): GearItem[] {
  return rows.flatMap((row) => {
    const item = mapGearItemRow(row);
    return item ? [item] : [];
  });
}

export function gearItemImage(item: GearItem, variant: CfVariant = 'card'): string | null {
  return resolveGearImage(
    { primaryImageCfId: item.primaryImageCfId, nobgCfImageId: item.nobgCfImageId, primaryImageUrl: item.primaryImageUrl },
    variant,
  );
}

/** Werte, die beim Anlegen oder Ändern eines Teils geschrieben werden. */
export interface GearItemInput {
  name: string;
  brand: string | null;
  description: string | null;
  modelNumber: string | null;
  productUrl: string | null;
  categoryId: string | null;
  subcategoryId: string | null;
  productTypeId: string | null;
  weightGrams: number | null;
  weightDisplayUnit: GearWeightUnit;
  pricePaid: number | null;
  currency: string | null;
  purchaseDate: string | null;
  retailer: string | null;
  primaryImageCfId: string | null;
  condition: GearCondition;
  status: GearStatus;
  notes: string | null;
  quantity: number;
  isFavourite: boolean;
  size: string | null;
  color: string | null;
  volumeLiters: number | null;
  materials: string | null;
}

/** Spaltennamen für INSERT/UPDATE. Nur gesetzte Felder werden geschrieben, damit Teil-Updates nichts überschreiben. */
export function toGearItemRow(input: Partial<GearItemInput>): Record<string, unknown> {
  const map: Record<keyof GearItemInput, string> = {
    name: 'name',
    brand: 'brand',
    description: 'description',
    modelNumber: 'model_number',
    productUrl: 'product_url',
    categoryId: 'category_id',
    subcategoryId: 'subcategory_id',
    productTypeId: 'product_type_id',
    weightGrams: 'weight_grams',
    weightDisplayUnit: 'weight_display_unit',
    pricePaid: 'price_paid',
    currency: 'currency',
    purchaseDate: 'purchase_date',
    retailer: 'retailer',
    primaryImageCfId: 'primary_image_cf_id',
    condition: 'condition',
    status: 'status',
    notes: 'notes',
    quantity: 'quantity',
    isFavourite: 'is_favourite',
    size: 'size',
    color: 'color',
    volumeLiters: 'volume_liters',
    materials: 'materials',
  };
  const row: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(map)) {
    const value = input[key as keyof GearItemInput];
    if (value !== undefined) row[column] = value;
  }
  return row;
}

export function gearItemToInput(item: GearItem): GearItemInput {
  return {
    name: item.name,
    brand: item.brand,
    description: item.description,
    modelNumber: item.modelNumber,
    productUrl: item.productUrl,
    categoryId: item.categoryId,
    subcategoryId: item.subcategoryId,
    productTypeId: item.productTypeId,
    weightGrams: item.weightGrams,
    weightDisplayUnit: item.weightDisplayUnit,
    pricePaid: item.pricePaid,
    currency: item.currency,
    purchaseDate: item.purchaseDate,
    retailer: item.retailer,
    primaryImageCfId: item.primaryImageCfId,
    condition: item.condition,
    status: item.status,
    notes: item.notes,
    quantity: item.quantity,
    isFavourite: item.isFavourite,
    size: item.size,
    color: item.color,
    volumeLiters: item.volumeLiters,
    materials: item.materials,
  };
}
