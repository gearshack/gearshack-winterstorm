import { act, fireEvent, screen } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import { Alert } from 'react-native';

import DeleteAccountScreen, { DELETE_CONFIRMATION_WORD } from '@/app/(app)/settings/delete-account';
import { renderScreen } from '@/test/render';

import { AccountError } from '../account';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('expo-haptics', () => ({ notificationAsync: jest.fn(), NotificationFeedbackType: { Success: 'success', Error: 'error', Warning: 'warning' } }));
jest.mock('expo-linking', () => ({ openURL: jest.fn() }));

const mockMutate = jest.fn();
let mockPending = false;
jest.mock('@/features/profile/account', () => ({
  ...jest.requireActual('@/features/profile/account'),
  useDeleteAccount: () => ({ mutate: mockMutate, isPending: mockPending }),
}));

let alertSpy: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockPending = false;
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => alertSpy.mockRestore());

/** Drückt im Dialog die zerstörerische Schaltfläche. */
function confirmInDialog() {
  const buttons = alertSpy.mock.calls[0][2] as { style?: string; onPress?: () => void }[];
  buttons.find((button) => button.style === 'destructive')?.onPress?.();
}

describe('DeleteAccountScreen', () => {
  it('erklärt Frist, Umfang und Abo', async () => {
    await renderScreen(<DeleteAccountScreen />);
    expect(screen.getByText('Your account is deleted after 30 days')).toBeTruthy();
    expect(screen.getByText(/Your profile, gear inventory, loadouts/)).toBeTruthy();
    expect(screen.getByText(/does not cancel a subscription/)).toBeTruthy();
  });

  it('führt zur Abo-Verwaltung von Apple', async () => {
    await renderScreen(<DeleteAccountScreen />);
    await fireEvent.press(screen.getByLabelText('Manage subscriptions'));
    expect(Linking.openURL).toHaveBeenCalledWith('https://apps.apple.com/account/subscriptions');
  });

  it('lässt das Löschen erst nach der Bestätigung zu', async () => {
    await renderScreen(<DeleteAccountScreen />);
    const button = screen.getByTestId('delete-account-button');
    expect(button.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(button);
    expect(alertSpy).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('field-confirm'), 'delet');
    expect(screen.getByTestId('delete-account-button').props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByTestId('field-confirm'), ` ${DELETE_CONFIRMATION_WORD.toLowerCase()} `);
    expect(screen.getByTestId('delete-account-button').props.accessibilityState.disabled).toBe(false);
  });

  it('fragt noch einmal nach und löscht erst auf Bestätigung', async () => {
    await renderScreen(<DeleteAccountScreen />);
    await fireEvent.changeText(screen.getByTestId('field-confirm'), 'DELETE');
    await fireEvent.press(screen.getByTestId('delete-account-button'));

    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(alertSpy.mock.calls[0][0]).toBe('Delete your account?');
    expect(mockMutate).not.toHaveBeenCalled();

    await act(async () => confirmInDialog());
    expect(mockMutate).toHaveBeenCalledTimes(1);
  });

  it('meldet ein gesperrtes Konto gesondert', async () => {
    await renderScreen(<DeleteAccountScreen />);
    await fireEvent.changeText(screen.getByTestId('field-confirm'), 'DELETE');
    await fireEvent.press(screen.getByTestId('delete-account-button'));
    await act(async () => confirmInDialog());
    await act(async () => mockMutate.mock.calls[0][1].onError(new AccountError('sanctioned')));
    expect(screen.getByText('This account cannot be deleted right now. Please contact support.')).toBeTruthy();
  });

  it('meldet andere Fehler allgemein', async () => {
    await renderScreen(<DeleteAccountScreen />);
    await fireEvent.changeText(screen.getByTestId('field-confirm'), 'DELETE');
    await fireEvent.press(screen.getByTestId('delete-account-button'));
    await act(async () => confirmInDialog());
    await act(async () => mockMutate.mock.calls[0][1].onError(new Error('offline')));
    expect(screen.getByText('Your account could not be deleted. Please try again.')).toBeTruthy();
  });
});
