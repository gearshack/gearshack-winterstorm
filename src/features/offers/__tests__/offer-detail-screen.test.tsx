import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import OfferDetailScreen from '@/app/(app)/settings/offers/[id]';
import { OfferError } from '@/features/offers/queries';
import * as routerMock from '@/test/expo-router-mock';
import { offer } from '@/test/offer-fixtures';
import { renderScreen, withScreenProviders } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));

const mockShowActionSheet = jest.fn();
jest.mock('@/lib/action-sheet', () => ({ showActionSheet: (options: unknown) => mockShowActionSheet(options) }));

const mockRefetch = jest.fn();
const mockMarkViewed = jest.fn();
const mockRespond = jest.fn();
const mockReport = jest.fn();
const mockBlock = jest.fn();
let mockOffer: Record<string, unknown>;
let mockLocation: unknown;

jest.mock('@/features/offers/queries', () => ({
  OfferError: class OfferError extends Error {},
  useOffer: () => ({ refetch: mockRefetch, ...mockOffer }),
  useMerchantLocation: () => ({ data: mockLocation }),
  useMarkOfferViewed: () => ({ mutate: mockMarkViewed }),
  useRespondToOffer: () => ({ mutate: mockRespond, isPending: false }),
  useReportOffer: () => ({ mutate: mockReport, isPending: false }),
  useBlockMerchant: () => ({ mutate: mockBlock, isPending: false }),
}));

const HOUR = 3_600_000;
const loaded = (data: unknown) => ({ data, isLoading: false, isError: false });
type Sheet = { title: string; message: string; cancelLabel: string; actions: { label: string; onPress: () => void }[] };
type AlertButton = { text: string; style?: string; onPress?: () => void };

let alertSpy: jest.SpyInstance;
const lastAlert = () => alertSpy.mock.calls.at(-1) as [string, string | undefined, AlertButton[] | undefined];

beforeEach(() => {
  jest.clearAllMocks();
  routerMock.params.current = { id: 'o1' };
  mockOffer = loaded(offer({ status: 'viewed', message: 'Passend zu deiner Wunschliste' }));
  mockLocation = { name: 'Filiale Harz', address: 'Bergstr. 4, Goslar' };
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});
afterEach(() => alertSpy.mockRestore());

describe('OfferDetailScreen', () => {
  it('zeigt Artikel, Händler, Preise, Rabatt, Frist, Standort und Nachricht', async () => {
    await renderScreen(<OfferDetailScreen />);
    expect(screen.getByText('Hilleberg Nallo 2')).toBeTruthy();
    expect(screen.getByText('Hilleberg')).toBeTruthy();
    expect(screen.getByText('From Berg & Zelt')).toBeTruthy();
    expect(screen.getByTestId('offer-price').props.children).toBe('€680.00');
    expect(screen.getByLabelText('Regular price: €800.00')).toBeTruthy();
    expect(screen.getByText('15% off')).toBeTruthy();
    expect(screen.getByText(/^Valid until .* \(10 d left\)$/)).toBeTruthy();
    expect(screen.getByText('Filiale Harz · Bergstr. 4, Goslar')).toBeTruthy();
    expect(screen.getByText('Passend zu deiner Wunschliste')).toBeTruthy();
    expect(screen.getByText('Seen')).toBeTruthy();
  });

  it('lässt Standort, Nachricht und Streichpreis weg, wenn es sie nicht gibt', async () => {
    mockLocation = null;
    mockOffer = loaded(offer({ status: 'viewed', message: null, regularPrice: 680, offerPrice: 680, discountPercent: 0, productBrand: null }));
    await renderScreen(<OfferDetailScreen />);
    expect(screen.queryByText('Message from the retailer')).toBeNull();
    expect(screen.queryByLabelText(/^Regular price/)).toBeNull();
    expect(screen.queryByText(/% off/)).toBeNull();
    expect(screen.queryByText(/Filiale/)).toBeNull();
  });

  describe('als angesehen markieren', () => {
    it('markiert ein neues Angebot beim Öffnen genau einmal', async () => {
      mockOffer = loaded(offer({ status: 'pending' }));
      const view = await renderScreen(<OfferDetailScreen />);
      expect(mockMarkViewed).toHaveBeenCalledTimes(1);
      expect(mockMarkViewed).toHaveBeenCalledWith('o1');
      await view.rerender(withScreenProviders(<OfferDetailScreen />));
      expect(mockMarkViewed).toHaveBeenCalledTimes(1);
    });

    it('lässt angesehene, abgelaufene und beantwortete Angebote in Ruhe', async () => {
      for (const next of [offer({ status: 'viewed' }), offer({ status: 'pending', expiresAt: new Date(Date.now() - HOUR).toISOString() }), offer({ status: 'accepted' })]) {
        mockOffer = loaded(next);
        const view = await renderScreen(<OfferDetailScreen />);
        await view.unmount();
      }
      expect(mockMarkViewed).not.toHaveBeenCalled();
    });
  });

  describe('annehmen und ablehnen', () => {
    it('bietet beides bei einem offenen Angebot an und nimmt es an', async () => {
      await renderScreen(<OfferDetailScreen />);
      await fireEvent.press(screen.getByTestId('offer-accept'));
      expect(mockRespond).toHaveBeenCalledWith({ offer: expect.objectContaining({ id: 'o1' }), accept: true }, expect.any(Object));
      expect(routerMock.router.back).not.toHaveBeenCalled();
    });

    it('fragt vor dem Ablehnen nach und kehrt danach zur Liste zurück', async () => {
      await renderScreen(<OfferDetailScreen />);
      await fireEvent.press(screen.getByTestId('offer-decline'));
      expect(mockRespond).not.toHaveBeenCalled();
      const [title, , buttons] = lastAlert();
      expect(title).toBe('Decline this offer?');
      await act(async () => buttons?.find((button) => button.style === 'destructive')?.onPress?.());
      expect(mockRespond).toHaveBeenCalledWith({ offer: expect.objectContaining({ id: 'o1' }), accept: false }, expect.any(Object));
      await act(async () => mockRespond.mock.calls[0][1].onSuccess());
      expect(routerMock.router.back).toHaveBeenCalled();
    });

    it('bleibt nach dem Annehmen auf dem Bildschirm', async () => {
      await renderScreen(<OfferDetailScreen />);
      await fireEvent.press(screen.getByTestId('offer-accept'));
      await act(async () => mockRespond.mock.calls[0][1].onSuccess());
      expect(routerMock.router.back).not.toHaveBeenCalled();
    });

    it('erklärt, wenn das Angebot nicht mehr beantwortet werden kann, und meldet andere Fehler allgemein', async () => {
      await renderScreen(<OfferDetailScreen />);
      await fireEvent.press(screen.getByTestId('offer-accept'));
      await act(async () => mockRespond.mock.calls[0][1].onError(new OfferError('not_respondable')));
      expect(alertSpy).toHaveBeenLastCalledWith('This offer can no longer be answered. It may have expired.');
      await act(async () => mockRespond.mock.calls[0][1].onError(new Error('kaputt')));
      expect(alertSpy).toHaveBeenLastCalledWith('That did not work. Please try again.');
    });

    it.each([
      ['accepted', 'You accepted this offer. Berg & Zelt can see your answer.'],
      ['declined', 'You declined this offer.'],
    ] as const)('zeigt bei "%s" eine Notiz und keine Schaltflächen', async (status, note) => {
      mockOffer = loaded(offer({ status }));
      await renderScreen(<OfferDetailScreen />);
      expect(screen.getByText(note)).toBeTruthy();
      expect(screen.queryByTestId('offer-accept')).toBeNull();
      expect(screen.queryByTestId('offer-decline')).toBeNull();
    });

    it('zeigt bei abgelaufener Frist "Expired" und keine Schaltflächen, auch wenn der Server noch "angesehen" meldet', async () => {
      mockOffer = loaded(offer({ status: 'viewed', expiresAt: new Date(Date.now() - HOUR).toISOString() }));
      await renderScreen(<OfferDetailScreen />);
      expect(screen.getByText('This offer has expired.')).toBeTruthy();
      expect(screen.getAllByText('Expired').length).toBeGreaterThan(0);
      expect(screen.queryByTestId('offer-accept')).toBeNull();
    });
  });

  describe('melden', () => {
    it('lässt einen Grund wählen und bedankt sich', async () => {
      await renderScreen(<OfferDetailScreen />);
      await fireEvent.press(screen.getByLabelText('Report offer'));
      const sheet = mockShowActionSheet.mock.calls[0][0] as Sheet;
      expect(sheet.actions.map((action) => action.label)).toEqual(['Spam or unwanted', 'Misleading information', 'Inappropriate content', 'Something else']);
      await act(async () => sheet.actions[1].onPress());
      expect(mockReport).toHaveBeenCalledWith({ offerId: 'o1', reason: 'misleading' }, expect.any(Object));
      await act(async () => mockReport.mock.calls[0][1].onSuccess());
      expect(alertSpy).toHaveBeenLastCalledWith('Thank you. We will review the offer.');
    });

    it('meldet, wenn die Meldung nicht ankommt', async () => {
      await renderScreen(<OfferDetailScreen />);
      await fireEvent.press(screen.getByLabelText('Report offer'));
      await act(async () => (mockShowActionSheet.mock.calls[0][0] as Sheet).actions[0].onPress());
      await act(async () => mockReport.mock.calls[0][1].onError());
      expect(alertSpy).toHaveBeenLastCalledWith('The report could not be sent. Please try again.');
    });
  });

  describe('Händler blockieren', () => {
    it('fragt nach, blockiert und geht zurück', async () => {
      await renderScreen(<OfferDetailScreen />);
      await fireEvent.press(screen.getByLabelText('Block Berg & Zelt'));
      const [title, , buttons] = lastAlert();
      expect(title).toBe('Block Berg & Zelt?');
      await act(async () => buttons?.find((button) => button.style === 'destructive')?.onPress?.());
      expect(mockBlock).toHaveBeenCalledWith('m1', expect.any(Object));
      await act(async () => mockBlock.mock.calls[0][1].onSuccess());
      expect(routerMock.router.back).toHaveBeenCalled();
    });

    it('meldet einen Fehler und bleibt', async () => {
      await renderScreen(<OfferDetailScreen />);
      await fireEvent.press(screen.getByLabelText('Block Berg & Zelt'));
      await act(async () => lastAlert()[2]?.find((button) => button.style === 'destructive')?.onPress?.());
      await act(async () => mockBlock.mock.calls[0][1].onError());
      expect(alertSpy).toHaveBeenLastCalledWith('The retailer could not be blocked. Please try again.');
      expect(routerMock.router.back).not.toHaveBeenCalled();
    });

    it('bricht ohne Blockieren ab', async () => {
      await renderScreen(<OfferDetailScreen />);
      await fireEvent.press(screen.getByLabelText('Block Berg & Zelt'));
      expect(mockBlock).not.toHaveBeenCalled();
    });
  });

  describe('Zustände des Ladens', () => {
    it('zeigt beim Laden Platzhalter', async () => {
      mockOffer = { data: undefined, isLoading: true, isError: false };
      await renderScreen(<OfferDetailScreen />);
      expect(screen.getByLabelText('Loading...')).toBeTruthy();
    });

    it('zeigt bei einem Fehler eine Meldung und lädt auf Wunsch neu', async () => {
      mockOffer = { data: undefined, isLoading: false, isError: true };
      await renderScreen(<OfferDetailScreen />);
      await fireEvent.press(screen.getByText('Try again'));
      expect(mockRefetch).toHaveBeenCalled();
    });

    it('zeigt "nicht gefunden" und führt zurück', async () => {
      mockOffer = loaded(null);
      await renderScreen(<OfferDetailScreen />);
      expect(screen.getByText('Offer not found')).toBeTruthy();
      await fireEvent.press(screen.getByText('Back'));
      expect(routerMock.router.back).toHaveBeenCalled();
    });
  });
});
