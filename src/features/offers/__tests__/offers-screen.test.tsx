import { act, fireEvent, screen } from '@testing-library/react-native';

import OffersScreen from '@/app/(app)/settings/offers';
import * as routerMock from '@/test/expo-router-mock';
import { blockedMerchant, offer } from '@/test/offer-fixtures';
import { renderScreen } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));

const mockRefetchOffers = jest.fn();
const mockRefetchBlocked = jest.fn();
let mockOffers: Record<string, unknown>;
let mockBlocked: Record<string, unknown>;

jest.mock('@/features/offers/queries', () => ({
  useOffers: () => ({ refetch: mockRefetchOffers, ...mockOffers }),
  useBlockedMerchants: () => ({ refetch: mockRefetchBlocked, ...mockBlocked }),
}));

const HOUR = 3_600_000;
const state = (data: unknown) => ({ data, isLoading: false, isError: false, isRefetching: false });

beforeEach(() => {
  jest.clearAllMocks();
  mockOffers = state([
    offer({ id: 'o1', status: 'pending', productName: 'Hilleberg Nallo 2' }),
    offer({ id: 'o2', status: 'accepted', productName: 'Petzl Actik' }),
    offer({ id: 'o3', status: 'declined', productName: 'MSR Hubba' }),
    offer({ id: 'o4', status: 'viewed', productName: 'Alt-Zelt', expiresAt: new Date(Date.now() - HOUR).toISOString() }),
  ]);
  mockBlocked = state([]);
});

describe('OffersScreen', () => {
  it('zeigt standardmäßig offene und angenommene Angebote mit Händler, Preis, Rabatt und Zustand', async () => {
    await renderScreen(<OffersScreen />);
    expect(screen.getByText('Hilleberg Nallo 2')).toBeTruthy();
    expect(screen.getByText('Petzl Actik')).toBeTruthy();
    expect(screen.queryByText('MSR Hubba')).toBeNull();
    expect(screen.queryByText('Alt-Zelt')).toBeNull();
    expect(screen.getAllByText('Berg & Zelt').length).toBeGreaterThan(0);
    expect(screen.getAllByText('€680.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('15% off').length).toBeGreaterThan(0);
    expect(screen.getByText('New')).toBeTruthy();
    expect(screen.getByText('Accepted')).toBeTruthy();
    expect(screen.getByText('10 d left')).toBeTruthy();
  });

  it('zeigt mit dem Schalter auch abgelaufene und abgelehnte; ein offenes Angebot nach Fristende heißt "Expired"', async () => {
    await renderScreen(<OffersScreen />);
    await fireEvent(screen.getByTestId('offers-show-all'), 'valueChange', true);
    expect(screen.getByText('MSR Hubba')).toBeTruthy();
    expect(screen.getByText('Alt-Zelt')).toBeTruthy();
    expect(screen.getByText('Declined')).toBeTruthy();
    expect(screen.getByText('Expired')).toBeTruthy();
  });

  it('blendet Angebote blockierter Händler aus und verweist auf die Sperrliste', async () => {
    mockOffers = state([offer({ id: 'o1', merchantId: 'm1', productName: 'Blockiert' }), offer({ id: 'o2', merchantId: 'm2', productName: 'Erlaubt' })]);
    mockBlocked = state([blockedMerchant({ merchantId: 'm1' })]);
    await renderScreen(<OffersScreen />);
    expect(screen.queryByText('Blockiert')).toBeNull();
    expect(screen.getByText('Erlaubt')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('offers-blocked'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/settings/offers/blocked');
  });

  it('zeigt ohne Sperren keinen Eintrag zur Sperrliste', async () => {
    await renderScreen(<OffersScreen />);
    expect(screen.queryByTestId('offers-blocked')).toBeNull();
  });

  it('öffnet ein Angebot beim Antippen', async () => {
    await renderScreen(<OffersScreen />);
    await fireEvent.press(screen.getByTestId('offer-o2'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/settings/offers/o2');
  });

  it('beschreibt die Zeile für VoiceOver mit Händler, Artikel, Preis, Rabatt, Zustand und Restzeit', async () => {
    mockOffers = state([offer({ id: 'o1' })]);
    await renderScreen(<OffersScreen />);
    expect(screen.getByTestId('offer-o1').props.accessibilityLabel).toBe('Berg & Zelt, Hilleberg Nallo 2, €680.00, 15% off, New, 10 d left');
  });

  it('zeigt Ersatztexte, wenn Händler und Artikel nicht lesbar sind', async () => {
    mockOffers = state([offer({ id: 'o1', merchantName: null, productName: null })]);
    await renderScreen(<OffersScreen />);
    expect(screen.getByText('Retailer')).toBeTruthy();
    expect(screen.getByText('Item')).toBeTruthy();
  });

  it('zeigt ohne Angebote einen Leerzustand, mit Schalter einen anderen Text', async () => {
    mockOffers = state([]);
    await renderScreen(<OffersScreen />);
    expect(screen.getByText('No offers yet')).toBeTruthy();
    await fireEvent(screen.getByTestId('offers-show-all'), 'valueChange', true);
    expect(screen.getByText('There are no offers at all yet.')).toBeTruthy();
  });

  it('zeigt einen Leerzustand, wenn alle Angebote abgelaufen sind', async () => {
    mockOffers = state([offer({ id: 'o3', status: 'declined' })]);
    await renderScreen(<OffersScreen />);
    expect(screen.getByText('No offers yet')).toBeTruthy();
  });

  it('zeigt beim Laden Platzhalter', async () => {
    mockOffers = { data: undefined, isLoading: true, isError: false, isRefetching: false };
    await renderScreen(<OffersScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
  });

  it('zeigt bei einem Fehler Meldung und lädt auf Wunsch neu', async () => {
    mockOffers = { data: undefined, isLoading: false, isError: true, isRefetching: false };
    await renderScreen(<OffersScreen />);
    expect(screen.getByText('Offers could not be loaded')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetchOffers).toHaveBeenCalled();
    expect(mockRefetchBlocked).toHaveBeenCalled();
  });

  it('lädt per Herunterziehen neu', async () => {
    await renderScreen(<OffersScreen />);
    await act(async () => screen.getByTestId('offers-list').props.refreshControl.props.onRefresh());
    expect(mockRefetchOffers).toHaveBeenCalled();
  });
});
