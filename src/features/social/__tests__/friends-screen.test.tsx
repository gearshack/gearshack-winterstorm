import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import FriendsScreen from '@/app/(app)/community/friends';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';
import { friend, friendRequest } from '@/test/social-fixtures';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));

let mockFlag: { enabled: boolean; isLoading: boolean };
jest.mock('@/features/flags/queries', () => ({ useFeatureFlag: () => mockFlag }));

const mockShowActionSheet = jest.fn();
jest.mock('@/lib/action-sheet', () => ({ showActionSheet: (options: unknown) => mockShowActionSheet(options) }));

const mockRefetchFriends = jest.fn();
const mockRefetchRequests = jest.fn();
const mockRespond = jest.fn();
const mockWithdraw = jest.fn();
const mockRemove = jest.fn();
const mockStart = jest.fn();
let mockFriends: Record<string, unknown>;
let mockRequests: Record<string, unknown>;

jest.mock('@/features/social/friend-queries', () => ({
  useFriends: () => ({ refetch: mockRefetchFriends, ...mockFriends }),
  useFriendRequests: () => ({ refetch: mockRefetchRequests, ...mockRequests }),
  useRespondToFriendRequest: () => ({ mutate: mockRespond, isPending: false }),
  useWithdrawFriendRequest: () => ({ mutate: mockWithdraw, isPending: false }),
  useRemoveFriend: () => ({ mutate: mockRemove }),
}));
jest.mock('@/features/messaging/queries', () => ({ useStartConversation: () => ({ mutate: mockStart }) }));

const state = (data: unknown) => ({ data, isLoading: false, isError: false, isRefetching: false });

type Sheet = { title: string; cancelLabel: string; actions: { label: string; destructive?: boolean; onPress: () => void }[] };
const lastSheet = () => mockShowActionSheet.mock.calls.at(-1)?.[0] as Sheet;

beforeEach(() => {
  jest.clearAllMocks();
  mockFlag = { enabled: true, isLoading: false };
  mockFriends = state([friend({ id: 'u2', name: 'Mira Berg' }), friend({ id: 'u5', name: 'Anna Moor', since: '' })]);
  mockRequests = state([friendRequest({ id: 'r1', name: 'Jonas Fels', message: 'Wir kennen uns vom Harz' }), friendRequest({ id: 'r2', userId: 'u4', name: 'Lena Moor', direction: 'outgoing' })]);
});

describe('FriendsScreen', () => {
  it('zeigt Anfragen, gesendete Anfragen und Freunde mit Überschriften', async () => {
    await renderScreen(<FriendsScreen />);
    for (const heading of ['Requests', 'Sent', 'Friends']) expect(screen.getByText(heading)).toBeTruthy();
    expect(screen.getByText('Jonas Fels')).toBeTruthy();
    expect(screen.getByText('Wir kennen uns vom Harz')).toBeTruthy();
    expect(screen.getByText('Lena Moor')).toBeTruthy();
    expect(screen.getByText(/Waiting for an answer/)).toBeTruthy();
    expect(screen.getByText('Mira Berg')).toBeTruthy();
    expect(screen.getByText('Anna Moor')).toBeTruthy();
  });

  it('zeigt bei einer eingehenden Anfrage ohne Text die Zeit', async () => {
    mockRequests = state([friendRequest({ id: 'r1', message: null })]);
    await renderScreen(<FriendsScreen />);
    expect(screen.getByText('1 h ago')).toBeTruthy();
  });

  it('nennt Freunde ohne Namen "Former member" und zeigt, seit wann man befreundet ist', async () => {
    mockFriends = state([friend({ id: 'u9', name: null, since: '2026-11-01T10:00:00Z' })]);
    mockRequests = state([]);
    await renderScreen(<FriendsScreen />);
    expect(screen.getByText('Former member')).toBeTruthy();
    expect(screen.getByText(/^Friends since /)).toBeTruthy();
  });

  describe('Anfragen', () => {
    it('nimmt eine eingehende Anfrage an', async () => {
      await renderScreen(<FriendsScreen />);
      await fireEvent.press(screen.getByTestId('accept-r1'));
      expect(mockRespond).toHaveBeenCalledWith({ requestId: 'r1', accept: true }, expect.any(Object));
    });

    it('lehnt eine eingehende Anfrage ab', async () => {
      await renderScreen(<FriendsScreen />);
      await fireEvent.press(screen.getByTestId('decline-r1'));
      expect(mockRespond).toHaveBeenCalledWith({ requestId: 'r1', accept: false }, expect.any(Object));
    });

    it('zieht eine gesendete Anfrage zurück', async () => {
      await renderScreen(<FriendsScreen />);
      await fireEvent.press(screen.getByTestId('withdraw-r2'));
      expect(mockWithdraw).toHaveBeenCalledWith('r2', expect.any(Object));
    });

    it('meldet Fehler bei allen drei Aktionen', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await renderScreen(<FriendsScreen />);
      await fireEvent.press(screen.getByTestId('accept-r1'));
      await fireEvent.press(screen.getByTestId('decline-r1'));
      await fireEvent.press(screen.getByTestId('withdraw-r2'));
      for (const mock of [mockRespond, mockRespond, mockWithdraw]) void mock;
      (mockRespond.mock.calls[0][1] as { onError: () => void }).onError();
      (mockRespond.mock.calls[1][1] as { onError: () => void }).onError();
      (mockWithdraw.mock.calls[0][1] as { onError: () => void }).onError();
      expect(alert).toHaveBeenCalledTimes(3);
      expect(alert).toHaveBeenCalledWith('That did not work. Please try again.');
      alert.mockRestore();
    });
  });

  describe('Freunde', () => {
    it('öffnet beim Antippen die Unterhaltung', async () => {
      await renderScreen(<FriendsScreen />);
      await fireEvent.press(screen.getByTestId('friend-u2'));
      expect(mockStart).toHaveBeenCalledWith('u2', expect.any(Object));
      (mockStart.mock.calls[0][1] as { onSuccess: (id: string) => void }).onSuccess('c7');
      expect(routerMock.router.push).toHaveBeenCalledWith('/community/messages/c7');
    });

    it('meldet, wenn die Unterhaltung nicht geöffnet werden konnte', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await renderScreen(<FriendsScreen />);
      await fireEvent.press(screen.getByTestId('friend-u2'));
      (mockStart.mock.calls[0][1] as { onError: () => void }).onError();
      expect(alert).toHaveBeenCalledWith('That did not work. Please try again.');
      alert.mockRestore();
    });

    it('bietet bei langem Druck Nachricht und Entfernen an', async () => {
      await renderScreen(<FriendsScreen />);
      await fireEvent(screen.getByTestId('friend-u2'), 'longPress');
      const sheet = lastSheet();
      expect(sheet.title).toBe('Mira Berg');
      expect(sheet.actions.map((a) => a.label)).toEqual(['Message', 'Remove friend']);
      expect(sheet.actions[1].destructive).toBe(true);

      sheet.actions[0].onPress();
      expect(mockStart).toHaveBeenCalledWith('u2', expect.any(Object));
    });

    it('fragt vor dem Entfernen nach und entfernt erst nach der Bestätigung', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await renderScreen(<FriendsScreen />);
      await fireEvent(screen.getByTestId('friend-u2'), 'longPress');
      lastSheet().actions[1].onPress();
      expect(mockRemove).not.toHaveBeenCalled();

      expect(alert.mock.calls[0][0]).toBe('Remove Mira Berg?');
      expect(alert.mock.calls[0][1]).toBe('You will no longer be friends. They will not be notified.');
      const buttons = alert.mock.calls[0][2] as { text: string; style?: string; onPress?: () => void }[];
      expect(buttons.map((b) => b.text)).toEqual(['Cancel', 'Remove']);
      buttons[1].onPress?.();
      expect(mockRemove).toHaveBeenCalledWith('u2', expect.any(Object));
      alert.mockRestore();
    });
  });

  describe('Zustände', () => {
    it('sagt, wie man zu Freunden kommt, wenn noch nichts da ist', async () => {
      mockFriends = state([]);
      mockRequests = state([]);
      await renderScreen(<FriendsScreen />);
      expect(screen.getByText('No friends yet')).toBeTruthy();
      expect(screen.getByText('After you exchanged messages with someone, you can send a friend request from the conversation.')).toBeTruthy();
    });

    it('zeigt beim Laden Platzhalter', async () => {
      mockFriends = { data: undefined, isLoading: true, isError: false, isRefetching: false };
      mockRequests = { data: undefined, isLoading: true, isError: false, isRefetching: false };
      await renderScreen(<FriendsScreen />);
      expect(screen.getByLabelText('Loading...')).toBeTruthy();
    });

    it('zeigt bei einem Fehler eine Meldung und lädt beides neu', async () => {
      mockFriends = { data: undefined, isLoading: false, isError: true, isRefetching: false };
      mockRequests = state([]);
      await renderScreen(<FriendsScreen />);
      expect(screen.getByText('Friends could not be loaded')).toBeTruthy();
      await fireEvent.press(screen.getByText('Try again'));
      expect(mockRefetchFriends).toHaveBeenCalledTimes(1);
      expect(mockRefetchRequests).toHaveBeenCalledTimes(1);
    });

    it('behält schon geladene Einträge, wenn das Neuladen scheitert', async () => {
      mockFriends = { ...state([friend()]), isError: true };
      mockRequests = state([]);
      await renderScreen(<FriendsScreen />);
      expect(screen.getByText('Mira Berg')).toBeTruthy();
      expect(screen.queryByText('Friends could not be loaded')).toBeNull();
    });

    it('lädt beim Herunterziehen beides neu', async () => {
      await renderScreen(<FriendsScreen />);
      const control = screen.getByTestId('friends-list').props.refreshControl as { props: { onRefresh: () => void } };
      await act(async () => control.props.onRefresh());
      expect(mockRefetchFriends).toHaveBeenCalledTimes(1);
      expect(mockRefetchRequests).toHaveBeenCalledTimes(1);
    });

    it('leitet zur Community um, wenn der Schalter "messaging" aus ist', async () => {
      mockFlag = { enabled: false, isLoading: false };
      await renderScreen(<FriendsScreen />);
      expect(screen.getByText('weiter-zu-/community')).toBeTruthy();
      expect(screen.queryByTestId('friends-list')).toBeNull();
    });
  });
});
