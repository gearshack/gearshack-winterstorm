import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import BlockedMerchantsScreen from '@/app/(app)/settings/offers/blocked';
import { blockedMerchant } from '@/test/offer-fixtures';
import { renderScreen } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));

const mockRefetch = jest.fn();
const mockUnblock = jest.fn();
let mockBlocked: Record<string, unknown>;

jest.mock('@/features/offers/queries', () => ({
  useBlockedMerchants: () => ({ refetch: mockRefetch, ...mockBlocked }),
  useUnblockMerchant: () => ({ mutate: mockUnblock, isPending: false }),
}));

const state = (data: unknown) => ({ data, isLoading: false, isError: false });

beforeEach(() => {
  jest.clearAllMocks();
  mockBlocked = state([blockedMerchant({ merchantId: 'm1', name: 'Berg & Zelt' }), blockedMerchant({ merchantId: 'm2', name: null, blockedAt: '' })]);
});

describe('BlockedMerchantsScreen', () => {
  it('listet blockierte Händler mit Datum; ohne Namen steht der Ersatztext da', async () => {
    await renderScreen(<BlockedMerchantsScreen />);
    expect(screen.getByText('Berg & Zelt')).toBeTruthy();
    expect(screen.getByText('Retailer')).toBeTruthy();
    expect(screen.getAllByText(/^Blocked on /)).toHaveLength(1);
  });

  it('hebt die Sperre auf', async () => {
    await renderScreen(<BlockedMerchantsScreen />);
    await fireEvent.press(screen.getByTestId('unblock-m1'));
    expect(mockUnblock).toHaveBeenCalledWith('m1', expect.objectContaining({ onError: expect.any(Function) }));
  });

  it('meldet, wenn das Aufheben scheitert', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderScreen(<BlockedMerchantsScreen />);
    await fireEvent.press(screen.getByTestId('unblock-m1'));
    await act(async () => mockUnblock.mock.calls[0][1].onError());
    expect(alert).toHaveBeenCalledWith('The block could not be lifted. Please try again.');
    alert.mockRestore();
  });

  it('zeigt einen Leerzustand', async () => {
    mockBlocked = state([]);
    await renderScreen(<BlockedMerchantsScreen />);
    expect(screen.getByText('No blocked retailers')).toBeTruthy();
  });

  it('zeigt beim Laden Platzhalter', async () => {
    mockBlocked = { data: undefined, isLoading: true, isError: false };
    await renderScreen(<BlockedMerchantsScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
  });

  it('zeigt bei einem Fehler eine Meldung und lädt auf Wunsch neu', async () => {
    mockBlocked = { data: undefined, isLoading: false, isError: true };
    await renderScreen(<BlockedMerchantsScreen />);
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetch).toHaveBeenCalled();
  });
});
