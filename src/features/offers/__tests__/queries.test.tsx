import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { blockedMerchant, offer, offerRow } from '@/test/offer-fixtures';
import { calls, resetSupabaseMock, setResult } from '@/test/supabase-mock';

import type { Offer } from '../offers';
import { OfferError, offerKeys, useBlockedMerchants, useBlockMerchant, useMarkOfferViewed, useMerchantLocation, useOffer, useOffers, useOfferSummary, useReportOffer, useRespondToOffer, useUnblockMerchant } from '../queries';

jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));
jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test/supabase-mock').clientModule);

const clients: QueryClient[] = [];
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper };
}

const called = (method: string) => calls.filter((call) => call.method === method).map((call) => call.args);
const HOUR = 3_600_000;

beforeEach(() => resetSupabaseMock());
afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

describe('useOffers', () => {
  it('lädt nur eigene Angebote, neueste zuerst', async () => {
    const { wrapper } = setup();
    setResult('merchant_offers', { data: [offerRow({ id: 'a' }), offerRow({ id: 'b', status: 'accepted' })], error: null });
    const { result, unmount } = await renderHook(() => useOffers(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    expect(called('merchant_offers.eq')).toContainEqual(['user_id', 'u1']);
    expect(called('merchant_offers.order')).toContainEqual(['created_at', { ascending: false }]);
    expect(called('merchant_offers.range')).toContainEqual([0, 199]);
    expect(result.current.data?.[1].status).toBe('accepted');
    await unmount();
  });

  it('meldet einen Fehler', async () => {
    const { wrapper } = setup();
    setResult('merchant_offers', { data: null, error: { message: 'kaputt' } });
    const { result, unmount } = await renderHook(() => useOffers(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    await unmount();
  });
});

describe('useOfferSummary', () => {
  it('zählt alle Angebote und die neuen, nicht abgelaufenen', async () => {
    const { wrapper } = setup();
    const future = new Date(Date.now() + 5 * HOUR).toISOString();
    const past = new Date(Date.now() - 5 * HOUR).toISOString();
    setResult('merchant_offers', {
      data: [
        { id: 'a', status: 'pending', expires_at: future },
        { id: 'b', status: 'pending', expires_at: past },
        { id: 'c', status: 'viewed', expires_at: future },
        { id: 7, status: 'pending', expires_at: future },
      ],
      error: null,
    });
    const { result, unmount } = await renderHook(() => useOfferSummary(), { wrapper });
    await waitFor(() => expect(result.current.total).toBe(3));
    expect(result.current.fresh).toBe(1);
    await unmount();
  });

  it('zeigt bei einem Fehler null', async () => {
    const { wrapper } = setup();
    setResult('merchant_offers', { data: null, error: { message: 'kaputt' } });
    const { result, unmount } = await renderHook(() => useOfferSummary(), { wrapper });
    await waitFor(() => expect(called('merchant_offers.select')).toHaveLength(1));
    expect(result.current).toEqual({ total: 0, fresh: 0 });
    await unmount();
  });
});

describe('useOffer', () => {
  it('nimmt ein Angebot aus der geladenen Liste, ohne nachzufragen', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(offerKeys.list('u1'), [offer({ id: 'o9' })]);
    const { result, unmount } = await renderHook(() => useOffer('o9'), { wrapper });
    await waitFor(() => expect(result.current.data?.id).toBe('o9'));
    expect(called('merchant_offers.select')).toHaveLength(0);
    await unmount();
  });

  it('lädt es sonst direkt, begrenzt auf den eigenen Nutzer', async () => {
    const { wrapper } = setup();
    setResult('merchant_offers', { data: [offerRow({ id: 'o5' })], error: null });
    const { result, unmount } = await renderHook(() => useOffer('o5'), { wrapper });
    await waitFor(() => expect(result.current.data?.id).toBe('o5'));
    expect(called('merchant_offers.eq')).toEqual(expect.arrayContaining([['id', 'o5'], ['user_id', 'u1']]));
    await unmount();
  });

  it('liefert null, wenn es das Angebot nicht gibt', async () => {
    const { wrapper } = setup();
    setResult('merchant_offers', { data: [], error: null });
    const { result, unmount } = await renderHook(() => useOffer('fehlt'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
    await unmount();
  });
});

describe('useMerchantLocation', () => {
  it('liest den Hauptstandort und fügt Straße und Ort zusammen', async () => {
    const { wrapper } = setup();
    setResult('merchant_locations', { data: [{ name: 'Filiale Harz', address_line1: 'Bergstr. 4', city: 'Goslar' }], error: null });
    const { result, unmount } = await renderHook(() => useMerchantLocation('m1'), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual({ name: 'Filiale Harz', address: 'Bergstr. 4, Goslar' }));
    expect(called('merchant_locations.eq')).toEqual(expect.arrayContaining([['merchant_id', 'm1'], ['is_primary', true]]));
    await unmount();
  });

  it('liefert null ohne Standort oder ohne Adresse', async () => {
    const { wrapper } = setup();
    setResult('merchant_locations', { data: [{ name: 'Filiale', address_line1: ' ', city: null }], error: null });
    const { result, unmount } = await renderHook(() => useMerchantLocation('m1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
    await unmount();
  });

  it('fragt ohne Händlerkennung gar nicht erst', async () => {
    const { wrapper } = setup();
    const { result, unmount } = await renderHook(() => useMerchantLocation(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(called('merchant_locations.select')).toHaveLength(0);
    await unmount();
  });
});

describe('useMarkOfferViewed', () => {
  it('setzt nur neue Angebote des Nutzers auf "angesehen" und aktualisiert die Liste', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(offerKeys.list('u1'), [offer({ id: 'o1' }), offer({ id: 'o2' })]);
    setResult('merchant_offers', { data: null, error: null });
    const { result, unmount } = await renderHook(() => useMarkOfferViewed(), { wrapper });
    await act(async () => result.current.mutate('o1'));
    await waitFor(() => expect(client.getQueryData<Offer[]>(offerKeys.list('u1'))?.[0].status).toBe('viewed'));
    expect(client.getQueryData<Offer[]>(offerKeys.list('u1'))?.[1].status).toBe('pending');
    const [update] = called('merchant_offers.update');
    expect(update[0]).toMatchObject({ status: 'viewed' });
    expect(update[0]).toHaveProperty('viewed_at');
    expect(called('merchant_offers.eq')).toEqual(expect.arrayContaining([['id', 'o1'], ['user_id', 'u1'], ['status', 'pending']]));
    await unmount();
  });

  it('lässt die Liste unverändert, wenn das Speichern scheitert', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(offerKeys.list('u1'), [offer({ id: 'o1' })]);
    setResult('merchant_offers', { data: null, error: { message: 'kaputt' } });
    const { result, unmount } = await renderHook(() => useMarkOfferViewed(), { wrapper });
    await act(async () => result.current.mutate('o1'));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(client.getQueryData<Offer[]>(offerKeys.list('u1'))?.[0].status).toBe('pending');
    await unmount();
  });
});

describe('useRespondToOffer', () => {
  it('nimmt ein angesehenes Angebot an, nur solange es noch offen ist', async () => {
    const { client, wrapper } = setup();
    const viewed = offer({ id: 'o1', status: 'viewed' });
    client.setQueryData(offerKeys.list('u1'), [viewed]);
    setResult('merchant_offers', { data: [{ id: 'o1' }], error: null });
    const { result, unmount } = await renderHook(() => useRespondToOffer(), { wrapper });
    await act(async () => result.current.mutate({ offer: viewed, accept: true }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBe('accepted');
    expect(called('merchant_offers.update')[0][0]).toMatchObject({ status: 'accepted' });
    expect(called('merchant_offers.in')).toContainEqual(['status', ['pending', 'viewed']]);
    expect(called('merchant_offers.eq')).toEqual(expect.arrayContaining([['id', 'o1'], ['user_id', 'u1']]));
    expect(client.getQueryData<Offer[]>(offerKeys.list('u1'))?.[0].status).toBe('accepted');
    await unmount();
  });

  it('lehnt ab', async () => {
    const { wrapper } = setup();
    const viewed = offer({ status: 'viewed' });
    setResult('merchant_offers', { data: [{ id: 'o1' }], error: null });
    const { result, unmount } = await renderHook(() => useRespondToOffer(), { wrapper });
    await act(async () => result.current.mutate({ offer: viewed, accept: false }));
    await waitFor(() => expect(result.current.data).toBe('declined'));
    await unmount();
  });

  it('antwortet nicht auf abgelaufene Angebote und fragt den Server gar nicht erst', async () => {
    const { wrapper } = setup();
    const expired = offer({ status: 'viewed', expiresAt: new Date(Date.now() - HOUR).toISOString() });
    const { result, unmount } = await renderHook(() => useRespondToOffer(), { wrapper });
    await act(async () => result.current.mutate({ offer: expired, accept: true }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBeInstanceOf(OfferError);
    expect(called('merchant_offers.update')).toHaveLength(0);
    await unmount();
  });

  it('meldet einen Fehler, wenn die Zeile sich inzwischen geändert hat (keine Zeile betroffen)', async () => {
    const { client, wrapper } = setup();
    const viewed = offer({ status: 'viewed' });
    client.setQueryData(offerKeys.list('u1'), [viewed]);
    setResult('merchant_offers', { data: [], error: null });
    const { result, unmount } = await renderHook(() => useRespondToOffer(), { wrapper });
    await act(async () => result.current.mutate({ offer: viewed, accept: true }));
    await waitFor(() => expect(result.current.error).toBeInstanceOf(OfferError));
    expect(client.getQueryData<Offer[]>(offerKeys.list('u1'))?.[0].status).toBe('viewed');
    await unmount();
  });

  it('reicht Serverfehler weiter', async () => {
    const { wrapper } = setup();
    setResult('merchant_offers', { data: null, error: { message: 'kaputt' } });
    const { result, unmount } = await renderHook(() => useRespondToOffer(), { wrapper });
    await act(async () => result.current.mutate({ offer: offer({ status: 'viewed' }), accept: true }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).not.toBeInstanceOf(OfferError);
    await unmount();
  });
});

describe('useReportOffer', () => {
  it('schreibt die Meldung mit dem eigenen Nutzer als Melder', async () => {
    const { wrapper } = setup();
    setResult('offer_reports', { data: null, error: null });
    const { result, unmount } = await renderHook(() => useReportOffer(), { wrapper });
    await act(async () => result.current.mutate({ offerId: 'o1', reason: 'spam', details: '  zu laut  ' }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(called('offer_reports.insert')[0][0]).toEqual({ offer_id: 'o1', reporter_id: 'u1', reason: 'spam', details: 'zu laut' });
    await unmount();
  });

  it('lässt leere Zusätze weg und meldet Fehler', async () => {
    const { wrapper } = setup();
    setResult('offer_reports', { data: null, error: { message: 'kaputt' } });
    const { result, unmount } = await renderHook(() => useReportOffer(), { wrapper });
    await act(async () => result.current.mutate({ offerId: 'o1', reason: 'other' }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(called('offer_reports.insert')[0][0]).toMatchObject({ details: null });
    await unmount();
  });
});

describe('blockierte Händler', () => {
  it('lädt die eigene Sperrliste', async () => {
    const { wrapper } = setup();
    setResult('merchant_blocks', { data: [{ merchant_id: 'm1', created_at: '2026-12-01T10:00:00Z', merchant: { business_name: 'Berg & Zelt', logo_url: null } }], error: null });
    const { result, unmount } = await renderHook(() => useBlockedMerchants(), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([blockedMerchant()]));
    expect(called('merchant_blocks.eq')).toContainEqual(['user_id', 'u1']);
    await unmount();
  });

  it('blockiert einen Händler', async () => {
    const { wrapper } = setup();
    setResult('merchant_blocks', { data: null, error: null });
    const { result, unmount } = await renderHook(() => useBlockMerchant(), { wrapper });
    await act(async () => result.current.mutate('m1'));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(called('merchant_blocks.insert')[0][0]).toEqual({ user_id: 'u1', merchant_id: 'm1', reason: null });
    await unmount();
  });

  it('wertet "schon blockiert" (eindeutige Regel) als Erfolg, andere Fehler nicht', async () => {
    const { wrapper } = setup();
    setResult('merchant_blocks', { data: null, error: { code: '23505', message: 'duplicate' } });
    const first = await renderHook(() => useBlockMerchant(), { wrapper });
    await act(async () => first.result.current.mutate('m1'));
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    await first.unmount();

    setResult('merchant_blocks', { data: null, error: { code: '42501', message: 'denied' } });
    const second = await renderHook(() => useBlockMerchant(), { wrapper });
    await act(async () => second.result.current.mutate('m2'));
    await waitFor(() => expect(second.result.current.isError).toBe(true));
    await second.unmount();
  });

  it('hebt eine Sperre auf und nimmt den Händler sofort aus der Liste', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(offerKeys.blocked('u1'), [blockedMerchant({ merchantId: 'm1' }), blockedMerchant({ merchantId: 'm2' })]);
    setResult('merchant_blocks', { data: null, error: null });
    const { result, unmount } = await renderHook(() => useUnblockMerchant(), { wrapper });
    await act(async () => result.current.mutate('m1'));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(called('merchant_blocks.eq')).toEqual(expect.arrayContaining([['user_id', 'u1'], ['merchant_id', 'm1']]));
    expect(called('merchant_blocks.delete')).toHaveLength(1);
    await unmount();
  });
});
