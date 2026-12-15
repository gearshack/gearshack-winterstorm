import type { BlockedMerchant, Offer } from '@/features/offers/offers';

const DAY = 86_400_000;

/** Angebot, wie die App es nach dem Einlesen kennt; Standard: neu, noch zehn Tage gültig. */
export function offer(overrides: Partial<Offer> = {}): Offer {
  return {
    id: 'o1',
    merchantId: 'm1',
    merchantName: 'Berg & Zelt',
    merchantLogo: null,
    productName: 'Hilleberg Nallo 2',
    productBrand: 'Hilleberg',
    productImage: null,
    regularPrice: 800,
    offerPrice: 680,
    discountPercent: 15,
    status: 'pending',
    message: null,
    expiresAt: new Date(Date.now() + 10 * DAY + 3_600_000).toISOString(),
    createdAt: new Date(Date.now() - DAY).toISOString(),
    ...overrides,
  };
}

/** Zeile aus `merchant_offers` mit Verknüpfungen, wie sie von Supabase kommt (Preise als Zahl oder Text). */
export function offerRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'o1',
    merchant_id: 'm1',
    regular_price: 800,
    offer_price: '680.00',
    message: null,
    status: 'pending',
    expires_at: new Date(Date.now() + 10 * DAY + 3_600_000).toISOString(),
    created_at: new Date(Date.now() - DAY).toISOString(),
    wishlist_item_id: null,
    merchant: { id: 'm1', business_name: 'Berg & Zelt', logo_url: null },
    catalog_item: { name: 'Hilleberg Nallo 2', brand: 'Hilleberg', image_url: null },
    ...overrides,
  };
}

export function blockedMerchant(overrides: Partial<BlockedMerchant> = {}): BlockedMerchant {
  return { merchantId: 'm1', name: 'Berg & Zelt', logo: null, blockedAt: '2026-12-01T10:00:00Z', ...overrides };
}
