import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/use-user-id';
import { supabase } from '@/lib/supabase/client';

import {
  countNew,
  isRespondable,
  mapBlockedMerchantRows,
  mapOfferRows,
  OFFER_COLUMNS,
  type BlockedMerchant,
  type Offer,
  type OfferReportReason,
  type OfferStatus,
} from './offers';

/** Wie viele Angebote die App höchstens lädt (neueste zuerst). */
export const OFFERS_LIMIT = 200;

export const offerKeys = {
  all: (userId: string) => ['offers', userId] as const,
  list: (userId: string) => ['offers', userId, 'list'] as const,
  summary: (userId: string) => ['offers', userId, 'summary'] as const,
  blocked: (userId: string) => ['offers', userId, 'blocked'] as const,
  location: (merchantId: string) => ['offers', 'location', merchantId] as const,
};

/** Fehler beim Antworten auf ein Angebot: abgelaufen oder schon beantwortet. */
export class OfferError extends Error {
  constructor(readonly code: 'not_respondable') {
    super(code);
    this.name = 'OfferError';
  }
}

/** Die Angebote des Nutzers (Tabelle `merchant_offers`; Händler sehen dort auch ihre gesendeten, darum der Filter auf den eigenen Nutzer). */
export function useOffers() {
  const userId = useUserId();
  return useQuery({
    queryKey: offerKeys.list(userId),
    queryFn: async (): Promise<Offer[]> => {
      const { data, error } = await supabase.from('merchant_offers').select(OFFER_COLUMNS).eq('user_id', userId).order('created_at', { ascending: false }).range(0, OFFERS_LIMIT - 1);
      if (error) throw error;
      return mapOfferRows(data);
    },
  });
}

/**
 * Kurzfassung für die Zeile in den Einstellungen: wie viele Angebote es gibt und wie viele neu sind.
 * Die Zeile erscheint erst, wenn es Angebote gibt (es gibt noch keine Händler, die welche senden).
 */
export function useOfferSummary(): { total: number; fresh: number } {
  const userId = useUserId();
  const { data } = useQuery({
    queryKey: offerKeys.summary(userId),
    queryFn: async (): Promise<{ total: number; fresh: number }> => {
      const { data: rows, error } = await supabase.from('merchant_offers').select('id, status, expires_at').eq('user_id', userId).range(0, OFFERS_LIMIT - 1);
      if (error) throw error;
      const list = (rows ?? []).flatMap((row) => (typeof row.id === 'string' && typeof row.status === 'string' && typeof row.expires_at === 'string' ? [{ status: row.status as OfferStatus, expiresAt: row.expires_at }] : []));
      return { total: list.length, fresh: countNew(list) };
    },
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
  return data ?? { total: 0, fresh: 0 };
}

/** Ein einzelnes Angebot: erst aus der Liste, sonst direkt geladen (etwa nach dem Antippen einer Benachrichtigung). */
export function useOffer(id: string) {
  const userId = useUserId();
  const client = useQueryClient();
  return useQuery({
    queryKey: [...offerKeys.all(userId), 'detail', id] as const,
    queryFn: async (): Promise<Offer | null> => {
      const cached = client.getQueryData<Offer[]>(offerKeys.list(userId))?.find((offer) => offer.id === id);
      if (cached) return cached;
      const { data, error } = await supabase.from('merchant_offers').select(OFFER_COLUMNS).eq('id', id).eq('user_id', userId).limit(1);
      if (error) throw error;
      return mapOfferRows(data)[0] ?? null;
    },
  });
}

/** Der Hauptstandort des Händlers (Name, Adresse), falls vorhanden. Standorte sind für freigegebene Händler öffentlich lesbar. */
export function useMerchantLocation(merchantId: string | undefined) {
  return useQuery({
    queryKey: offerKeys.location(merchantId ?? ''),
    enabled: Boolean(merchantId),
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<{ name: string | null; address: string } | null> => {
      const { data, error } = await supabase.from('merchant_locations').select('name, address_line1, city').eq('merchant_id', merchantId as string).eq('is_primary', true).limit(1);
      if (error) throw error;
      const row = data?.[0];
      if (!row) return null;
      const address = [row.address_line1, row.city].filter((part): part is string => typeof part === 'string' && part.trim() !== '').join(', ');
      return address ? { name: typeof row.name === 'string' ? row.name : null, address } : null;
    },
  });
}

/** Ersetzt ein Angebot in der Liste und im Einzelstand; danach muss der Zähler neu geholt werden. */
function useOfferPatch() {
  const userId = useUserId();
  const client = useQueryClient();
  return (id: string, patch: Partial<Offer>) => {
    client.setQueryData<Offer[]>(offerKeys.list(userId), (current) => current?.map((offer) => (offer.id === id ? { ...offer, ...patch } : offer)));
    client.setQueryData<Offer | null>([...offerKeys.all(userId), 'detail', id], (current) => (current ? { ...current, ...patch } : current));
    void client.invalidateQueries({ queryKey: offerKeys.summary(userId) });
  };
}

/** Markiert ein neues Angebot als angesehen (Voraussetzung, damit der Händlerbericht stimmt und der Zähler sinkt). */
export function useMarkOfferViewed() {
  const userId = useUserId();
  const patch = useOfferPatch();
  return useMutation({
    mutationFn: async (offerId: string): Promise<void> => {
      const { error } = await supabase.from('merchant_offers').update({ status: 'viewed', viewed_at: new Date().toISOString() }).eq('id', offerId).eq('user_id', userId).eq('status', 'pending');
      if (error) throw error;
    },
    onSuccess: (_void, offerId) => patch(offerId, { status: 'viewed' }),
  });
}

/**
 * Nimmt ein Angebot an oder lehnt es ab. Nur offene, nicht abgelaufene Angebote lassen sich beantworten; die Bedingung steht auch
 * in der Abfrage, damit ein zwischenzeitlich geändertes Angebot nicht überschrieben wird.
 */
export function useRespondToOffer() {
  const userId = useUserId();
  const patch = useOfferPatch();
  return useMutation({
    mutationFn: async ({ offer, accept }: { offer: Offer; accept: boolean }): Promise<OfferStatus> => {
      if (!isRespondable(offer)) throw new OfferError('not_respondable');
      const status: OfferStatus = accept ? 'accepted' : 'declined';
      const { data, error } = await supabase.from('merchant_offers').update({ status, responded_at: new Date().toISOString() }).eq('id', offer.id).eq('user_id', userId).in('status', ['pending', 'viewed']).select('id');
      if (error) throw error;
      if (!data || data.length === 0) throw new OfferError('not_respondable');
      return status;
    },
    onSuccess: (status, { offer }) => patch(offer.id, { status }),
  });
}

/** Meldet ein Angebot (Tabelle `offer_reports`; die Richtlinie verlangt, dass `reporter_id` der eigene Nutzer ist). */
export function useReportOffer() {
  const userId = useUserId();
  return useMutation({
    mutationFn: async ({ offerId, reason, details }: { offerId: string; reason: OfferReportReason; details?: string }): Promise<void> => {
      const { error } = await supabase.from('offer_reports').insert({ offer_id: offerId, reporter_id: userId, reason, details: details?.trim() || null });
      if (error) throw error;
    },
  });
}

/** Händler, von denen der Nutzer keine Angebote mehr will (Tabelle `merchant_blocks`). */
export function useBlockedMerchants() {
  const userId = useUserId();
  return useQuery({
    queryKey: offerKeys.blocked(userId),
    queryFn: async (): Promise<BlockedMerchant[]> => {
      const { data, error } = await supabase.from('merchant_blocks').select('merchant_id, created_at, merchant:merchants(business_name, logo_url)').eq('user_id', userId).order('created_at', { ascending: false }).range(0, 199);
      if (error) throw error;
      return mapBlockedMerchantRows(data);
    },
  });
}

/** Blockiert einen Händler. War er schon blockiert (eindeutige Regel auf Nutzer und Händler), gilt das als geglückt. */
export function useBlockMerchant() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (merchantId: string): Promise<void> => {
      const { error } = await supabase.from('merchant_blocks').insert({ user_id: userId, merchant_id: merchantId, reason: null });
      if (error && (error as { code?: string }).code !== '23505') throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: offerKeys.blocked(userId) }),
  });
}

export function useUnblockMerchant() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (merchantId: string): Promise<void> => {
      const { error } = await supabase.from('merchant_blocks').delete().eq('user_id', userId).eq('merchant_id', merchantId);
      if (error) throw error;
    },
    onSuccess: (_void, merchantId) => {
      client.setQueryData<BlockedMerchant[]>(offerKeys.blocked(userId), (current) => current?.filter((block) => block.merchantId !== merchantId));
      void client.invalidateQueries({ queryKey: offerKeys.blocked(userId) });
    },
  });
}
