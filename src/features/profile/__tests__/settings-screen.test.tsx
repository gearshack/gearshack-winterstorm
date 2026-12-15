import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import SettingsScreen, { SUPPORT_EMAIL } from '@/app/(app)/settings/index';
import { profile } from '@/test/profile-fixtures';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));
jest.mock('expo-linking', () => ({ openSettings: jest.fn(), openURL: jest.fn(), createURL: jest.fn() }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.2.3' } } }));
jest.mock('@/lib/env', () => ({ env: { apiUrl: 'https://example.test' } }));

const mockSignOut = jest.fn();
jest.mock('@/features/auth/actions', () => ({ signOut: () => mockSignOut() }));
jest.mock('@/features/auth/session-provider', () => ({ useSession: () => ({ session: { user: { email: 'jyn@example.com' } }, isLoading: false }) }));

let mockUnreadNotifications = 0;
jest.mock('@/features/social/notification-queries', () => ({ useUnreadNotificationCount: () => mockUnreadNotifications }));

let mockOfferSummary = { total: 0, fresh: 0 };
jest.mock('@/features/offers/queries', () => ({ useOfferSummary: () => mockOfferSummary }));

let mockProfile: ReturnType<typeof profile> | null | undefined;
jest.mock('@/features/profile/queries', () => ({ useProfile: () => ({ data: mockProfile }) }));

beforeEach(() => {
  jest.clearAllMocks();
  mockUnreadNotifications = 0;
  mockOfferSummary = { total: 0, fresh: 0 };
  mockProfile = profile({ displayName: 'Jyn Berg', weightUnit: 'kg', currency: 'USD' });
  mockSignOut.mockResolvedValue(undefined);
});

describe('SettingsScreen', () => {
  it('zeigt Profilkarte mit Name und E-Mail und aktuelle Einheiten', async () => {
    await renderScreen(<SettingsScreen />);
    expect(screen.getByText('Jyn Berg')).toBeTruthy();
    expect(screen.getByText('jyn@example.com')).toBeTruthy();
    expect(screen.getByText('kg · USD')).toBeTruthy();
    expect(screen.getByText('1.2.3')).toBeTruthy();
  });

  it('zeigt den Tarif nur als Stand, ohne Kauf oder Link', async () => {
    mockProfile = profile({ subscriptionStatus: 'active', subscriptionTier: 'trailblazer' });
    await renderScreen(<SettingsScreen />);
    const row = screen.getByTestId('settings-plan');
    expect(screen.getByText('Plan')).toBeTruthy();
    expect(screen.getByText('Trailblazer')).toBeTruthy();
    await fireEvent.press(row);
    expect(routerMock.router.push).not.toHaveBeenCalled();
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  });

  it('zeigt "Kostenlos" ohne Abo und lässt die Zeile ohne Profil weg', async () => {
    const first = await renderScreen(<SettingsScreen />);
    expect(screen.getByText('Free')).toBeTruthy();
    await first.unmount();
    mockProfile = undefined;
    await renderScreen(<SettingsScreen />);
    expect(screen.queryByTestId('settings-plan')).toBeNull();
  });

  it('nimmt die E-Mail als Namen, solange es kein Profil gibt', async () => {
    mockProfile = undefined;
    await renderScreen(<SettingsScreen />);
    expect(screen.getByLabelText('Edit profile: jyn@example.com')).toBeTruthy();
  });

  it('führt zu Profil, Benachrichtigungen, Einheiten, Privatsphäre, Blockierten und Konto löschen', async () => {
    await renderScreen(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('settings-profile'));
    await fireEvent.press(screen.getByTestId('settings-notifications'));
    await fireEvent.press(screen.getByTestId('settings-preferences'));
    await fireEvent.press(screen.getByTestId('settings-privacy'));
    await fireEvent.press(screen.getByTestId('settings-blocked'));
    await fireEvent.press(screen.getByTestId('settings-delete-account'));
    expect(routerMock.router.push.mock.calls.map((call) => call[0])).toEqual([
      '/settings/profile',
      '/settings/notifications',
      '/settings/preferences',
      '/settings/privacy',
      '/settings/blocked',
      '/settings/delete-account',
    ]);
  });

  it('zeigt die Zahl ungelesener Benachrichtigungen, aber bei null nichts', async () => {
    mockUnreadNotifications = 4;
    const first = await renderScreen(<SettingsScreen />);
    expect(screen.getByLabelText('Notifications, 4')).toBeTruthy();
    await first.unmount();

    mockUnreadNotifications = 0;
    await renderScreen(<SettingsScreen />);
    expect(screen.getByLabelText('Notifications')).toBeTruthy();
  });

  it('zeigt den Eintrag Angebote erst, wenn es Angebote gibt, mit der Zahl neuer', async () => {
    const first = await renderScreen(<SettingsScreen />);
    expect(screen.queryByTestId('settings-offers')).toBeNull();
    await first.unmount();

    mockOfferSummary = { total: 3, fresh: 2 };
    const second = await renderScreen(<SettingsScreen />);
    expect(screen.getByLabelText('Offers, 2')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('settings-offers'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/settings/offers');
    await second.unmount();

    mockOfferSummary = { total: 3, fresh: 0 };
    await renderScreen(<SettingsScreen />);
    expect(screen.getByLabelText('Offers')).toBeTruthy();
  });

  it('öffnet die Rechtstexte der Web-App im Browserfenster', async () => {
    await renderScreen(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('settings-legal-privacy'));
    await fireEvent.press(screen.getByTestId('settings-legal-terms'));
    await fireEvent.press(screen.getByTestId('settings-legal-imprint'));
    expect((WebBrowser.openBrowserAsync as jest.Mock).mock.calls.map((call) => call[0])).toEqual([
      'https://example.test/legal/privacy',
      'https://example.test/legal/agb',
      'https://example.test/legal/impressum',
    ]);
  });

  it('öffnet das Mailprogramm für den Support und die Systemeinstellungen für die Sprache', async () => {
    await renderScreen(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('settings-support'));
    expect(Linking.openURL).toHaveBeenCalledWith(`mailto:${SUPPORT_EMAIL}`);
    await fireEvent.press(screen.getByLabelText('Language, Device language'));
    expect(Linking.openSettings).toHaveBeenCalled();
  });

  it('meldet ab', async () => {
    await renderScreen(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('settings-sign-out'));
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
  });

  it('zeigt einen Fehler, wenn das Abmelden scheitert, und lässt es erneut zu', async () => {
    mockSignOut.mockRejectedValueOnce(new Error('offline'));
    await renderScreen(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('settings-sign-out'));
    expect(await screen.findByText('Sign out failed. Please try again.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('settings-sign-out'));
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(2));
  });
});
