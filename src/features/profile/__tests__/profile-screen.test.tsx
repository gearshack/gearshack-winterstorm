import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import ProfileScreen from '@/app/(app)/settings/profile';
import { profile } from '@/test/profile-fixtures';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('expo-haptics', () => ({ notificationAsync: jest.fn(), NotificationFeedbackType: { Success: 'success', Error: 'error', Warning: 'warning' } }));

const mockMutate = jest.fn();
const mockRefetch = jest.fn();
let mockState: { data: ReturnType<typeof profile> | null | undefined; isLoading: boolean };
jest.mock('@/features/profile/queries', () => ({
  useProfile: () => ({ ...mockState, refetch: mockRefetch }),
  useUpdateProfile: () => ({ mutate: mockMutate, isPending: false }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockState = { data: profile({ displayName: 'Jyn Berg', trailName: 'Fuchs', bio: 'Hallo' }), isLoading: false };
});

describe('ProfileScreen', () => {
  it('füllt das Formular mit dem Profil', async () => {
    await renderScreen(<ProfileScreen />);
    expect(screen.getByTestId('field-display-name').props.value).toBe('Jyn Berg');
    expect(screen.getByTestId('field-trail-name').props.value).toBe('Fuchs');
    expect(screen.getByTestId('field-bio').props.value).toBe('Hallo');
    expect(screen.getByText('5 of 500 characters')).toBeTruthy();
  });

  it('zeigt beim Laden Platzhalter', async () => {
    mockState = { data: undefined, isLoading: true };
    await renderScreen(<ProfileScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
  });

  it('bietet bei einem Ladefehler erneutes Laden an', async () => {
    mockState = { data: null, isLoading: false };
    await renderScreen(<ProfileScreen />);
    expect(screen.getByText('Your settings could not be loaded')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Try again'));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('prüft den Namen und speichert nichts bei Fehlern', async () => {
    await renderScreen(<ProfileScreen />);
    await fireEvent.changeText(screen.getByTestId('field-display-name'), 'J');
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText('Please enter at least 2 characters.')).toBeTruthy();
    expect(mockMutate).not.toHaveBeenCalled();
    // Der Fehler verschwindet, sobald weitergetippt wird.
    await fireEvent.changeText(screen.getByTestId('field-display-name'), 'Jy');
    expect(screen.queryByText('Please enter at least 2 characters.')).toBeNull();
  });

  it('lehnt eine zu lange Beschreibung ab', async () => {
    await renderScreen(<ProfileScreen />);
    await fireEvent.changeText(screen.getByTestId('field-bio'), 'a'.repeat(501));
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText('The description can have at most 500 characters.')).toBeTruthy();
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it('speichert bereinigte Werte und schließt den Bildschirm', async () => {
    await renderScreen(<ProfileScreen />);
    await fireEvent.changeText(screen.getByTestId('field-display-name'), '  Jyn B.  ');
    await fireEvent.changeText(screen.getByTestId('field-trail-name'), '');
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockMutate).toHaveBeenCalledWith({ display_name: 'Jyn B.', trail_name: null, bio: 'Hallo' }, expect.any(Object));
    await act(async () => {
      mockMutate.mock.calls[0][1].onSuccess();
    });
    expect(routerMock.router.back).toHaveBeenCalled();
  });

  it('zeigt eine Meldung, wenn das Speichern scheitert', async () => {
    await renderScreen(<ProfileScreen />);
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {
      mockMutate.mock.calls[0][1].onError(new Error('offline'));
    });
    expect(await screen.findByText('Your changes could not be saved. Please try again.')).toBeTruthy();
    expect(routerMock.router.back).not.toHaveBeenCalled();
  });

  it('schließt ohne Änderungen sofort, fragt aber bei Änderungen nach', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen(<ProfileScreen />);
    await fireEvent.press(screen.getByLabelText('Cancel'));
    expect(routerMock.router.back).toHaveBeenCalledTimes(1);
    expect(alert).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('field-bio'), 'Neu');
    await fireEvent.press(screen.getByLabelText('Cancel'));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(routerMock.router.back).toHaveBeenCalledTimes(1);
    const buttons = alert.mock.calls[0][2] ?? [];
    buttons.find((button) => button.style === 'destructive')?.onPress?.();
    expect(routerMock.router.back).toHaveBeenCalledTimes(2);
    alert.mockRestore();
  });
});
