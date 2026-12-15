import { mapGearItemRow, type GearItem } from '@/features/inventory/gear-item';

export function gearItem(overrides: Record<string, unknown> = {}): GearItem {
  const item = mapGearItemRow({
    id: 'g1',
    name: 'Hornet 2P',
    brand: 'NEMO',
    weight_grams: 850,
    weight_display_unit: 'g',
    condition: 'new',
    status: 'own',
    quantity: 1,
    is_favourite: false,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  });
  if (!item) throw new Error('fixture invalid');
  return item;
}
