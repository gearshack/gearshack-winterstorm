import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import MessagesScreen from '@/app/(app)/community/messages/index';
import { conversation, participant } from '@/test/messaging-fixtures';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen, withScreenProviders } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));

let mockFlag: { enabled: boolean; isLoading: boolean };
jest.mock('@/features/flags/queries', () => ({ useFeatureFlag: () => mockFlag }));

const mockShowActionSheet = jest.fn();
jest.mock('@/lib/action-sheet', () => ({ showActionSheet: (options: unknown) => mockShowActionSheet(options) }));

const mockRefetch = jest.fn();
const mockMutate = jest.fn();
let mockQuery: Record<string, unknown>;
jest.mock('@/features/messaging/queries', () => ({
  useConversations: () => ({ refetch: mockRefetch, ...mockQuery }),
  useSetConversationFlag: () => ({ mutate: mockMutate }),
}));

const mira = conversation({ id: 'c1', unread: 2, updatedAt: '2026-12-15T10:00:00Z' });
const jonas = conversation({
  id: 'c2',
  updatedAt: '2026-12-15T12:00:00Z',
  lastMessage: { id: 'm9', content: 'Bis Samstag', type: 'text', senderId: 'u1', senderName: 'Jyn Berg', createdAt: '2026-12-15T12:00:00Z' },
  participants: [participant({ id: 'u1', name: 'Jyn Berg' }), participant({ id: 'u3', name: 'Jonas Fels' })],
});
const archivedChat = conversation({
  id: 'c3',
  archived: true,
  participants: [participant({ id: 'u1', name: 'Jyn Berg' }), participant({ id: 'u4', name: 'Lena Moor' })],
  lastMessage: { id: 'm3', content: 'Alt', type: 'text', senderId: 'u4', senderName: 'Lena Moor', createdAt: '2026-12-01T10:00:00Z' },
});

beforeEach(() => {
  jest.clearAllMocks();
  mockFlag = { enabled: true, isLoading: false };
  mockQuery = { data: [mira, jonas], isLoading: false, isError: false, isRefetching: false };
});

describe('MessagesScreen', () => {
  it('zeigt die Unterhaltungen, die jüngste zuerst, mit Name, Vorschau und ungelesenen', async () => {
    await renderScreen(<MessagesScreen />);

    const rows = screen.getAllByTestId(/^conversation-c\d+$/);
    expect(rows.map((row) => row.props.testID)).toEqual(['conversation-c2', 'conversation-c1']);
    expect(screen.getByText('Jonas Fels')).toBeTruthy();
    expect(screen.getByText('You: Bis Samstag')).toBeTruthy();
    expect(screen.getByText('Mira Berg')).toBeTruthy();
    expect(screen.getByText('Hallo!')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('beschreibt eine Zeile für VoiceOver mit Name, ungelesenen, Vorschau und Zeit', async () => {
    await renderScreen(<MessagesScreen />);
    const label = screen.getByTestId('conversation-c1').props.accessibilityLabel as string;
    expect(label.startsWith('Mira Berg, 2 unread, Hallo!')).toBe(true);
  });

  it('öffnet eine Unterhaltung', async () => {
    await renderScreen(<MessagesScreen />);
    await fireEvent.press(screen.getByTestId('conversation-c1'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/community/messages/c1');
  });

  it('beginnt über die Symbolleiste eine neue Nachricht', async () => {
    await renderScreen(<MessagesScreen />);
    await fireEvent.press(screen.getByLabelText('New message'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/community/messages/new');
  });

  it('zeigt ohne Unterhaltungen einen leeren Zustand mit Weg zur ersten Nachricht', async () => {
    mockQuery = { data: [], isLoading: false, isError: false, isRefetching: false };
    await renderScreen(<MessagesScreen />);
    expect(screen.getByText('No messages yet')).toBeTruthy();
    await fireEvent.press(screen.getByText('New message'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/community/messages/new');
  });

  it('zeigt beim Laden Platzhalter', async () => {
    mockQuery = { data: undefined, isLoading: true, isError: false, isRefetching: false };
    await renderScreen(<MessagesScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
    expect(screen.queryByText('No messages yet')).toBeNull();
  });

  it('zeigt bei einem Ladefehler eine Meldung und lädt auf Wunsch neu', async () => {
    mockQuery = { data: undefined, isLoading: false, isError: true, isRefetching: false };
    await renderScreen(<MessagesScreen />);
    expect(screen.getByText('Messages could not be loaded')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('behält bei einem Ladefehler schon geladene Unterhaltungen', async () => {
    mockQuery = { data: [mira], isLoading: false, isError: true, isRefetching: false };
    await renderScreen(<MessagesScreen />);
    expect(screen.getByText('Mira Berg')).toBeTruthy();
    expect(screen.queryByText('Messages could not be loaded')).toBeNull();
  });

  it('lädt beim Herunterziehen neu', async () => {
    await renderScreen(<MessagesScreen />);
    const control = screen.getByTestId('conversation-list').props.refreshControl as { props: { onRefresh: () => void } };
    await act(async () => control.props.onRefresh());
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  describe('Archiv', () => {
    beforeEach(() => {
      mockQuery = { data: [mira, archivedChat], isLoading: false, isError: false, isRefetching: false };
    });

    it('zeigt die Auswahl Eingang/Archiv nur, wenn es Archiviertes gibt', async () => {
      mockQuery = { data: [mira], isLoading: false, isError: false, isRefetching: false };
      await renderScreen(<MessagesScreen />);
      expect(screen.queryByTestId('view-archived')).toBeNull();
    });

    it('trennt Eingang und Archiv', async () => {
      await renderScreen(<MessagesScreen />);
      expect(screen.getByText('Mira Berg')).toBeTruthy();
      expect(screen.queryByText('Lena Moor')).toBeNull();

      await fireEvent.press(screen.getByTestId('view-archived'));
      expect(screen.getByText('Lena Moor')).toBeTruthy();
      expect(screen.queryByText('Mira Berg')).toBeNull();

      await fireEvent.press(screen.getByTestId('view-inbox'));
      expect(screen.getByText('Mira Berg')).toBeTruthy();
    });

    it('kehrt zum Eingang zurück, wenn die letzte archivierte Unterhaltung wieder im Eingang landet', async () => {
      const { rerender } = await renderScreen(<MessagesScreen />);
      await fireEvent.press(screen.getByTestId('view-archived'));
      expect(screen.getByText('Lena Moor')).toBeTruthy();

      // Die Unterhaltung wird zurückgeholt: es ist nichts mehr archiviert, die Auswahl verschwindet.
      mockQuery = { data: [mira, { ...archivedChat, archived: false }], isLoading: false, isError: false, isRefetching: false };
      await rerender(withScreenProviders(<MessagesScreen />));
      expect(screen.queryByTestId('view-archived')).toBeNull();
      expect(screen.getByText('Lena Moor')).toBeTruthy();
      expect(screen.getByText('Mira Berg')).toBeTruthy();
      expect(screen.queryByText('Nothing archived')).toBeNull();
    });
  });

  describe('Optionen per langem Druck', () => {
    function lastSheet() {
      return mockShowActionSheet.mock.calls.at(-1)?.[0] as { cancelLabel: string; actions: { label: string; onPress: () => void }[] };
    }

    it('bietet Stummschalten und Archivieren', async () => {
      await renderScreen(<MessagesScreen />);
      await fireEvent(screen.getByTestId('conversation-c1'), 'longPress');
      const sheet = lastSheet();
      expect(sheet.cancelLabel).toBe('Cancel');
      expect(sheet.actions.map((a) => a.label)).toEqual(['Mute', 'Archive']);

      sheet.actions[0].onPress();
      expect(mockMutate).toHaveBeenLastCalledWith({ conversationId: 'c1', flag: { is_muted: true } }, expect.any(Object));
      sheet.actions[1].onPress();
      expect(mockMutate).toHaveBeenLastCalledWith({ conversationId: 'c1', flag: { is_archived: true } }, expect.any(Object));
    });

    it('bietet bei stummer und archivierter Unterhaltung die Umkehr an', async () => {
      mockQuery = { data: [{ ...mira, muted: true }, archivedChat], isLoading: false, isError: false, isRefetching: false };
      await renderScreen(<MessagesScreen />);

      await fireEvent(screen.getByTestId('conversation-c1'), 'longPress');
      expect(lastSheet().actions.map((a) => a.label)).toEqual(['Unmute', 'Archive']);
      lastSheet().actions[0].onPress();
      expect(mockMutate).toHaveBeenLastCalledWith({ conversationId: 'c1', flag: { is_muted: false } }, expect.any(Object));

      await fireEvent.press(screen.getByTestId('view-archived'));
      await fireEvent(screen.getByTestId('conversation-c3'), 'longPress');
      expect(lastSheet().actions.map((a) => a.label)).toEqual(['Mute', 'Move to inbox']);
      lastSheet().actions[1].onPress();
      expect(mockMutate).toHaveBeenLastCalledWith({ conversationId: 'c3', flag: { is_archived: false } }, expect.any(Object));
    });

    it('meldet einen Fehler beim Umschalten', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await renderScreen(<MessagesScreen />);
      await fireEvent(screen.getByTestId('conversation-c1'), 'longPress');
      lastSheet().actions[0].onPress();
      (mockMutate.mock.calls[0][1] as { onError: () => void }).onError();
      expect(alert).toHaveBeenCalledWith('That did not work. Please try again.');
      alert.mockRestore();
    });
  });

  it('leitet zur Community um, wenn der Schalter "messaging" aus ist', async () => {
    mockFlag = { enabled: false, isLoading: false };
    await renderScreen(<MessagesScreen />);
    expect(screen.getByText('weiter-zu-/community')).toBeTruthy();
    expect(screen.queryByTestId('conversation-list')).toBeNull();
  });
});
