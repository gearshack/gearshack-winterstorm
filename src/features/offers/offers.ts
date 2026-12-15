import { z } from 'zod';

/** Zustände eines Händlerangebots (`merchant_offers.status`, per CHECK-Regel der Datenbank begrenzt). */
export type OfferStatus = 'pending' | 'viewed' | 'accepted' | 'declined' | 'expired' | 'converted';

/** Erlaubte Übergänge wie im Web (`VALID_OFFER_TRANSITIONS`). Abgelehnt, abgelaufen und gekauft sind Endzustände. */
const TRANSITIONS: Record<OfferStatus, readonly OfferStatus[]> = {
  pending: ['viewed', 'expired'],
  viewed: ['accepted', 'declined', 'expired'],
  accepted: ['converted', 'expired'],
  declined: [],
  expired: [],
  converted: [],
};

export function canTransition(from: OfferStatus, to: OfferStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export const OFFER_REPORT_REASONS = ['spam', 'misleading', 'inappropriate', 'other'] as const;
export type OfferReportReason = (typeof OFFER_REPORT_REASONS)[number];

/** Spalten für Liste und Detail; Händler und Artikel als Verknüpfung (ohne `!inner`, damit Angebote nicht verschwinden, wenn ein Händler später gesperrt wird). */
export const OFFER_COLUMNS =
  'id, merchant_id, regular_price, offer_price, message, status, expires_at, created_at, wishlist_item_id, merchant:merchants(id, business_name, logo_url), catalog_item:merchant_catalog_items(name, brand, image_url)';

export interface Offer {
  id: string;
  merchantId: string;
  merchantName: string | null;
  merchantLogo: string | null;
  productName: string | null;
  productBrand: string | null;
  productImage: string | null;
  regularPrice: number;
  offerPrice: number;
  /** Rabatt in ganzen Prozent, 0 wenn der Normalpreis fehlt. */
  discountPercent: number;
  /** Zustand aus der Datenbank (nicht auf Ablauf geprüft; dafür `effectiveStatus`). */
  status: OfferStatus;
  message: string | null;
  expiresAt: string;
  createdAt: string;
}

const money = z.coerce.number().finite();

const rowSchema = z.object({
  id: z.string(),
  merchant_id: z.string(),
  regular_price: money,
  offer_price: money,
  message: z.string().nullish(),
  status: z.enum(['pending', 'viewed', 'accepted', 'declined', 'expired', 'converted']),
  expires_at: z.string(),
  created_at: z.string(),
  merchant: z.object({ business_name: z.string().nullish(), logo_url: z.string().nullish() }).nullish(),
  catalog_item: z.object({ name: z.string().nullish(), brand: z.string().nullish(), image_url: z.string().nullish() }).nullish(),
});

/** Rabatt in ganzen Prozent (wie `calculateDiscountPercent` im Web); bei fehlendem oder ungültigem Normalpreis 0. */
export function discountPercent(regularPrice: number, offerPrice: number): number {
  if (!Number.isFinite(regularPrice) || !Number.isFinite(offerPrice) || regularPrice <= 0) return 0;
  return Math.round(((regularPrice - offerPrice) / regularPrice) * 100);
}

/** Wandelt Zeilen aus `merchant_offers` um; unlesbare Zeilen fallen weg, die Reihenfolge bleibt. */
export function mapOfferRows(rows: unknown): Offer[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row): Offer[] => {
    const parsed = rowSchema.safeParse(row);
    if (!parsed.success) return [];
    const r = parsed.data;
    return [
      {
        id: r.id,
        merchantId: r.merchant_id,
        merchantName: r.merchant?.business_name ?? null,
        merchantLogo: r.merchant?.logo_url ?? null,
        productName: r.catalog_item?.name ?? null,
        productBrand: r.catalog_item?.brand ?? null,
        productImage: r.catalog_item?.image_url ?? null,
        regularPrice: r.regular_price,
        offerPrice: r.offer_price,
        discountPercent: discountPercent(r.regular_price, r.offer_price),
        status: r.status,
        message: r.message ?? null,
        expiresAt: r.expires_at,
        createdAt: r.created_at,
      },
    ];
  });
}

/**
 * Zustand, wie ihn der Nutzer sieht: Ein noch offenes Angebot (neu oder angesehen), dessen Frist vorbei ist, gilt als abgelaufen,
 * auch wenn der Server es noch nicht umgestellt hat. Angenommene Angebote bleiben angenommen.
 */
export function effectiveStatus(offer: Pick<Offer, 'status' | 'expiresAt'>, now: Date = new Date()): OfferStatus {
  const open = offer.status === 'pending' || offer.status === 'viewed';
  return open && new Date(offer.expiresAt).getTime() <= now.getTime() ? 'expired' : offer.status;
}

/** Angenommen oder abgelehnt werden kann ein Angebot, solange es offen und nicht abgelaufen ist. */
export function isRespondable(offer: Pick<Offer, 'status' | 'expiresAt'>, now: Date = new Date()): boolean {
  const status = effectiveStatus(offer, now);
  return status === 'pending' || status === 'viewed';
}

/** Gültig sind offene und angenommene Angebote; abgelaufene, abgelehnte und gekaufte erscheinen nur auf Wunsch. */
export function isCurrent(offer: Pick<Offer, 'status' | 'expiresAt'>, now: Date = new Date()): boolean {
  const status = effectiveStatus(offer, now);
  return status === 'pending' || status === 'viewed' || status === 'accepted';
}

/** Neue Angebote (noch nicht angesehen, nicht abgelaufen) für die Zahl am Eintrag. */
export function countNew(offers: readonly Pick<Offer, 'status' | 'expiresAt'>[], now: Date = new Date()): number {
  return offers.filter((offer) => effectiveStatus(offer, now) === 'pending').length;
}

export type OfferExpiry = { unit: 'expired' } | { unit: 'days' | 'hours'; amount: number } | { unit: 'soon' };

/** Restzeit bis zum Ablauf: Tage, sonst Stunden, sonst "bald"; nach Ablauf `expired`. Die Texte kommen aus den Übersetzungen. */
export function offerExpiry(expiresAt: string, now: Date = new Date()): OfferExpiry {
  const diff = new Date(expiresAt).getTime() - now.getTime();
  if (!Number.isFinite(diff) || diff <= 0) return { unit: 'expired' };
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(hours / 24);
  if (days > 0) return { unit: 'days', amount: days };
  if (hours > 0) return { unit: 'hours', amount: hours };
  return { unit: 'soon' };
}

// ---------------------------------------------------------------------------
// Blockierte Händler
// ---------------------------------------------------------------------------

export interface BlockedMerchant {
  merchantId: string;
  name: string | null;
  logo: string | null;
  blockedAt: string;
}

const blockSchema = z.object({
  merchant_id: z.string(),
  created_at: z.string().nullish(),
  merchant: z.object({ business_name: z.string().nullish(), logo_url: z.string().nullish() }).nullish(),
});

export function mapBlockedMerchantRows(rows: unknown): BlockedMerchant[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row): BlockedMerchant[] => {
    const parsed = blockSchema.safeParse(row);
    if (!parsed.success) return [];
    const b = parsed.data;
    return [{ merchantId: b.merchant_id, name: b.merchant?.business_name ?? null, logo: b.merchant?.logo_url ?? null, blockedAt: b.created_at ?? '' }];
  });
}

/** Bevorzugter Händlername für die Anzeige; ohne Namen der übersetzte Ersatztext. */
export function merchantLabel(name: string | null, fallback: string): string {
  return name?.trim() || fallback;
}
