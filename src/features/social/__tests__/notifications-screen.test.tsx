import { act, fireEvent, screen } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { Alert } from 'react-native';

import NotificationsScreen from '@/app/(app)/settings/notifications';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';
import { notification } from '@/test/social-fixtures';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));
jest.mock('@/lib/env', () => ({ env: { apiUrl: 'https://example.test' } }));

const mockShowActionSheet = jest.fn();
jest.mock('@/lib/action-sheet', () => ({ showActionSheet: (options: unknown) => mockShowActionSheet(options) }));

const mockRefetch = jest.fn();
const mockMarkRead = jest.fn();
const mockMarkAll = jest.fn();
const mockDelete = jest.fn();
let mockQuery: Record<string, unknown>;
jest.mock('@/features/social/notification-queries', () => ({
  useNotifications: () => ({ refetch: mockRefetch, ...mockQuery }),
  useMarkNotificationRead: () => ({ mutate: mockMarkRead }),
  useMarkAllNotificationsRead: () => ({ mutate: mockMarkAll }),
  useDeleteNotification: () => ({ mutate: mockDelete }),
}));

const system = notification({ id: 'n1', message: 'Your export is ready' });
const read = notification({ id: 'n2', message: 'Old news', isRead: true });
const request = notification({ id: 'n3', type: 'friend_request', kind: 'friend_request', message: 'You have a new friend request' });
const comment = notification({ id: 'n4', type: 'loadout_comment', kind: 'comment', referenceType: '9f301f7c-bce1', message: 'Mira commented on your loadout' });
const message = notification({ id: 'n5', type: 'message_received', kind: 'message', message: 'New message' });

beforeEach(() => {
  jest.clearAllMocks();
  mockQuery = { data: [system, read], isLoading: false, isError: false, isRefetching: false };
});

type Sheet = { cancelLabel: string; actions: { label: string; destructive?: boolean; onPress: () => void }[] };
const lastSheet = () => mockShowActionSheet.mock.calls.at(-1)?.[0] as Sheet;

describe('NotificationsScreen', () => {
  it('zeigt Benachrichtigungen mit Text und Zeit, Ungelesene mit Punkt', async () => {
    await renderScreen(<NotificationsScreen />);
    expect(screen.getByText('Your export is ready')).toBeTruthy();
    expect(screen.getByText('Old news')).toBeTruthy();
    expect(screen.getAllByText('5 min ago').length).toBe(2);
    expect(screen.getByTestId('notification-dot-n1')).toBeTruthy();
    expect(screen.queryByTestId('notification-dot-n2')).toBeNull();
  });

  it('beschreibt eine ungelesene Zeile für VoiceOver mit "Unread"', async () => {
    await renderScreen(<NotificationsScreen />);
    expect(screen.getByTestId('notification-n1').props.accessibilityLabel).toBe('Unread, Your export is ready, 5 min ago');
    expect(screen.getByTestId('notification-n2').props.accessibilityLabel).toBe('Old news, 5 min ago');
  });

  it('übersetzt feste Meldungen des Servers zu Freundschaften', async () => {
    mockQuery = { data: [request, { ...request, id: 'n6', type: 'friend_request_accepted', kind: 'friend_accepted', message: 'Your friend request was accepted' }], isLoading: false, isError: false, isRefetching: false };
    await renderScreen(<NotificationsScreen />);
    expect(screen.getByText('You have a new friend request')).toBeTruthy();
    expect(screen.getByText('Your friend request was accepted')).toBeTruthy();
  });

  it('markiert beim Antippen als gelesen, ohne zu navigieren, wenn es kein Ziel gibt', async () => {
    await renderScreen(<NotificationsScreen />);
    await fireEvent.press(screen.getByTestId('notification-n1'));
    expect(mockMarkRead).toHaveBeenCalledWith('n1', expect.any(Object));
    expect(routerMock.router.push).not.toHaveBeenCalled();
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  });

  it('markiert Gelesenes nicht erneut', async () => {
    await renderScreen(<NotificationsScreen />);
    await fireEvent.press(screen.getByTestId('notification-n2'));
    expect(mockMarkRead).not.toHaveBeenCalled();
  });

  it('führt Freundschafts- und Nachrichten-Meldungen in die App', async () => {
    mockQuery = { data: [request, message], isLoading: false, isError: false, isRefetching: false };
    await renderScreen(<NotificationsScreen />);
    await fireEvent.press(screen.getByTestId('notification-n3'));
    expect(routerMock.router.push).toHaveBeenLastCalledWith('/community/friends');
    await fireEvent.press(screen.getByTestId('notification-n5'));
    expect(routerMock.router.push).toHaveBeenLastCalledWith('/community/messages');
  });

  it('öffnet Kommentare zu geteilten Packlisten im Browserfenster', async () => {
    mockQuery = { data: [comment], isLoading: false, isError: false, isRefetching: false };
    await renderScreen(<NotificationsScreen />);
    await fireEvent.press(screen.getByTestId('notification-n4'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://example.test/shakedown/9f301f7c-bce1');
    expect(mockMarkRead).toHaveBeenCalledWith('n4', expect.any(Object));
  });

  it('öffnet ein Angebot direkt in der App', async () => {
    const id = '6b1d9f0e-1c1c-4a0e-9d6a-0f2f6a7d1b11';
    mockQuery = { data: [{ ...request, id: 'n7', type: 'offer_received', kind: 'offer', referenceId: id, message: 'New offer' }], isLoading: false, isError: false, isRefetching: false };
    await renderScreen(<NotificationsScreen />);
    await fireEvent.press(screen.getByTestId('notification-n7'));
    expect(routerMock.router.push).toHaveBeenLastCalledWith(`/settings/offers/${id}`);
    expect(mockMarkRead).toHaveBeenCalledWith('n7', expect.any(Object));
  });

  it('meldet einen Fehler beim Markieren', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderScreen(<NotificationsScreen />);
    await fireEvent.press(screen.getByTestId('notification-n1'));
    (mockMarkRead.mock.calls[0][1] as { onError: () => void }).onError();
    expect(alert).toHaveBeenCalledWith('That did not work. Please try again.');
    alert.mockRestore();
  });

  describe('Optionen per langem Druck', () => {
    it('bietet bei Ungelesenem "Als gelesen markieren" und Löschen', async () => {
      await renderScreen(<NotificationsScreen />);
      await fireEvent(screen.getByTestId('notification-n1'), 'longPress');
      expect(lastSheet().actions.map((a) => a.label)).toEqual(['Mark as read', 'Delete']);
      expect(lastSheet().actions[1].destructive).toBe(true);
      lastSheet().actions[0].onPress();
      expect(mockMarkRead).toHaveBeenCalledWith('n1', expect.any(Object));
      lastSheet().actions[1].onPress();
      expect(mockDelete).toHaveBeenCalledWith('n1', expect.any(Object));
    });

    it('bietet bei Gelesenem nur Löschen', async () => {
      await renderScreen(<NotificationsScreen />);
      await fireEvent(screen.getByTestId('notification-n2'), 'longPress');
      expect(lastSheet().actions.map((a) => a.label)).toEqual(['Delete']);
    });

    it('meldet einen Fehler beim Löschen', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await renderScreen(<NotificationsScreen />);
      await fireEvent(screen.getByTestId('notification-n2'), 'longPress');
      lastSheet().actions[0].onPress();
      (mockDelete.mock.calls[0][1] as { onError: () => void }).onError();
      expect(alert).toHaveBeenCalledWith('That did not work. Please try again.');
      alert.mockRestore();
    });
  });

  describe('Alle als gelesen markieren', () => {
    it('erscheint nur, solange es Ungelesenes gibt, und markiert alle', async () => {
      await renderScreen(<NotificationsScreen />);
      await fireEvent.press(screen.getByLabelText('Mark all as read'));
      expect(mockMarkAll).toHaveBeenCalledWith(undefined, expect.any(Object));
    });

    it('fehlt, wenn alles gelesen ist', async () => {
      mockQuery = { data: [read], isLoading: false, isError: false, isRefetching: false };
      await renderScreen(<NotificationsScreen />);
      expect(screen.queryByLabelText('Mark all as read')).toBeNull();
    });
  });

  it('sagt "Nothing new", wenn es nichts gibt', async () => {
    mockQuery = { data: [], isLoading: false, isError: false, isRefetching: false };
    await renderScreen(<NotificationsScreen />);
    expect(screen.getByText('Nothing new')).toBeTruthy();
  });

  it('zeigt beim Laden Platzhalter', async () => {
    mockQuery = { data: undefined, isLoading: true, isError: false, isRefetching: false };
    await renderScreen(<NotificationsScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
    expect(screen.queryByText('Nothing new')).toBeNull();
  });

  it('zeigt bei einem Ladefehler eine Meldung und lädt auf Wunsch neu', async () => {
    mockQuery = { data: undefined, isLoading: false, isError: true, isRefetching: false };
    await renderScreen(<NotificationsScreen />);
    expect(screen.getByText('Notifications could not be loaded')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('lädt beim Herunterziehen neu', async () => {
    await renderScreen(<NotificationsScreen />);
    const control = screen.getByTestId('notification-list').props.refreshControl as { props: { onRefresh: () => void } };
    await act(async () => control.props.onRefresh());
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });
});
