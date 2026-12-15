import { offer, offerRow } from '@/test/offer-fixtures';

import {
  canTransition,
  countNew,
  discountPercent,
  effectiveStatus,
  isCurrent,
  isRespondable,
  mapBlockedMerchantRows,
  mapOfferRows,
  merchantLabel,
  offerExpiry,
} from '../offers';

const now = new Date('2026-12-15T12:00:00Z');
const at = (offsetMs: number) => new Date(now.getTime() + offsetMs).toISOString();
const HOUR = 3_600_000;

describe('canTransition', () => {
  it('erlaubt die Übergänge des Webs', () => {
    expect(canTransition('pending', 'viewed')).toBe(true);
    expect(canTransition('viewed', 'accepted')).toBe(true);
    expect(canTransition('viewed', 'declined')).toBe(true);
    expect(canTransition('accepted', 'converted')).toBe(true);
  });

  it('sperrt Sprünge und Endzustände', () => {
    expect(canTransition('pending', 'accepted')).toBe(false);
    expect(canTransition('declined', 'accepted')).toBe(false);
    expect(canTransition('expired', 'viewed')).toBe(false);
    expect(canTransition('converted', 'declined')).toBe(false);
  });
});

describe('discountPercent', () => {
  it('rundet auf ganze Prozent', () => {
    expect(discountPercent(800, 680)).toBe(15);
    expect(discountPercent(99.9, 89.9)).toBe(10);
  });

  it('liefert 0 bei fehlendem, nullem oder ungültigem Normalpreis', () => {
    expect(discountPercent(0, 10)).toBe(0);
    expect(discountPercent(-5, 10)).toBe(0);
    expect(discountPercent(Number.NaN, 10)).toBe(0);
    expect(discountPercent(100, Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('zeigt negative Rabatte, wenn das Angebot teurer ist (der Server prüft das nicht)', () => {
    expect(discountPercent(100, 120)).toBe(-20);
  });
});

describe('mapOfferRows', () => {
  it('wandelt eine Zeile um, auch mit Preisen als Text', () => {
    const [mapped] = mapOfferRows([offerRow({ message: 'Für deine Tour', status: 'viewed' })]);
    expect(mapped).toMatchObject({ id: 'o1', merchantId: 'm1', merchantName: 'Berg & Zelt', productName: 'Hilleberg Nallo 2', productBrand: 'Hilleberg', regularPrice: 800, offerPrice: 680, discountPercent: 15, status: 'viewed', message: 'Für deine Tour' });
  });

  it('behält Angebote, wenn Händler oder Artikel nicht mehr lesbar sind', () => {
    const [mapped] = mapOfferRows([offerRow({ merchant: null, catalog_item: null })]);
    expect(mapped.merchantName).toBeNull();
    expect(mapped.productName).toBeNull();
    expect(mapped.productImage).toBeNull();
  });

  it('lässt unlesbare Zeilen weg und behält die Reihenfolge', () => {
    const rows = [offerRow({ id: 'a' }), offerRow({ id: 'b', status: 'unbekannt' }), offerRow({ id: 'c', offer_price: 'abc' }), null, 'x', offerRow({ id: 'd' })];
    expect(mapOfferRows(rows).map((row) => row.id)).toEqual(['a', 'd']);
  });

  it('liefert bei Nicht-Listen eine leere Liste', () => {
    expect(mapOfferRows(null)).toEqual([]);
    expect(mapOfferRows({})).toEqual([]);
  });
});

describe('Zustand mit Frist', () => {
  it('macht ein offenes Angebot nach Fristende zu "abgelaufen"', () => {
    expect(effectiveStatus({ status: 'pending', expiresAt: at(-1) }, now)).toBe('expired');
    expect(effectiveStatus({ status: 'viewed', expiresAt: at(0) }, now)).toBe('expired');
  });

  it('lässt angenommene, abgelehnte und gültige Angebote unverändert', () => {
    expect(effectiveStatus({ status: 'accepted', expiresAt: at(-HOUR) }, now)).toBe('accepted');
    expect(effectiveStatus({ status: 'declined', expiresAt: at(-HOUR) }, now)).toBe('declined');
    expect(effectiveStatus({ status: 'pending', expiresAt: at(HOUR) }, now)).toBe('pending');
  });

  it('erlaubt Antworten nur bei offenen, nicht abgelaufenen Angeboten', () => {
    expect(isRespondable({ status: 'pending', expiresAt: at(HOUR) }, now)).toBe(true);
    expect(isRespondable({ status: 'viewed', expiresAt: at(HOUR) }, now)).toBe(true);
    expect(isRespondable({ status: 'viewed', expiresAt: at(-HOUR) }, now)).toBe(false);
    expect(isRespondable({ status: 'accepted', expiresAt: at(HOUR) }, now)).toBe(false);
    expect(isRespondable({ status: 'declined', expiresAt: at(HOUR) }, now)).toBe(false);
  });

  it('zählt offene und angenommene Angebote als aktuell', () => {
    expect(isCurrent({ status: 'pending', expiresAt: at(HOUR) }, now)).toBe(true);
    expect(isCurrent({ status: 'accepted', expiresAt: at(-HOUR) }, now)).toBe(true);
    expect(isCurrent({ status: 'viewed', expiresAt: at(-HOUR) }, now)).toBe(false);
    expect(isCurrent({ status: 'declined', expiresAt: at(HOUR) }, now)).toBe(false);
    expect(isCurrent({ status: 'converted', expiresAt: at(HOUR) }, now)).toBe(false);
  });

  it('zählt nur neue, nicht abgelaufene Angebote', () => {
    const list = [
      { status: 'pending' as const, expiresAt: at(HOUR) },
      { status: 'pending' as const, expiresAt: at(-HOUR) },
      { status: 'viewed' as const, expiresAt: at(HOUR) },
      { status: 'pending' as const, expiresAt: at(2 * HOUR) },
    ];
    expect(countNew(list, now)).toBe(2);
    expect(countNew([], now)).toBe(0);
  });
});

describe('offerExpiry', () => {
  it('nennt volle Tage, sonst Stunden, sonst "bald"', () => {
    expect(offerExpiry(at(3 * 24 * HOUR + 5 * HOUR), now)).toEqual({ unit: 'days', amount: 3 });
    expect(offerExpiry(at(24 * HOUR), now)).toEqual({ unit: 'days', amount: 1 });
    expect(offerExpiry(at(23 * HOUR + 59 * 60_000), now)).toEqual({ unit: 'hours', amount: 23 });
    expect(offerExpiry(at(2 * HOUR), now)).toEqual({ unit: 'hours', amount: 2 });
    expect(offerExpiry(at(30 * 60_000), now)).toEqual({ unit: 'soon' });
  });

  it('meldet abgelaufen bei Vergangenheit, Gleichstand und ungültigem Datum', () => {
    expect(offerExpiry(at(-1), now)).toEqual({ unit: 'expired' });
    expect(offerExpiry(at(0), now)).toEqual({ unit: 'expired' });
    expect(offerExpiry('kein-datum', now)).toEqual({ unit: 'expired' });
  });

  it('nutzt die Fixture mit zehn Tagen Restzeit', () => {
    expect(offerExpiry(offer().expiresAt).unit).toBe('days');
  });
});

describe('blockierte Händler', () => {
  it('liest Zeilen mit und ohne lesbaren Händler', () => {
    const rows = [
      { merchant_id: 'm1', created_at: '2026-12-01T10:00:00Z', merchant: { business_name: 'Berg & Zelt', logo_url: 'https://x/logo.png' } },
      { merchant_id: 'm2', created_at: null, merchant: null },
      { created_at: 'x' },
    ];
    expect(mapBlockedMerchantRows(rows)).toEqual([
      { merchantId: 'm1', name: 'Berg & Zelt', logo: 'https://x/logo.png', blockedAt: '2026-12-01T10:00:00Z' },
      { merchantId: 'm2', name: null, logo: null, blockedAt: '' },
    ]);
    expect(mapBlockedMerchantRows(undefined)).toEqual([]);
  });

  it('nimmt den Ersatztext, wenn der Name fehlt oder leer ist', () => {
    expect(merchantLabel('Berg & Zelt', 'Händler')).toBe('Berg & Zelt');
    expect(merchantLabel('  ', 'Händler')).toBe('Händler');
    expect(merchantLabel(null, 'Händler')).toBe('Händler');
  });
});
