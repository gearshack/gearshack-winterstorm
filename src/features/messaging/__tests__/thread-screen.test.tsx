import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import ThreadScreen from '@/app/(app)/community/messages/[id]';
import { MessagingError } from '@/features/messaging/messaging';
import { FriendError } from '@/features/social/friends';
import { conversation, message, participant } from '@/test/messaging-fixtures';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));

let mockFlag: { enabled: boolean; isLoading: boolean };
jest.mock('@/features/flags/queries', () => ({ useFeatureFlag: () => mockFlag }));

let mockBlocked = new Set<string>();
jest.mock('@/features/community/blocks', () => ({ useBlockedUserIds: () => ({ blocked: mockBlocked, isLoading: false }) }));

const mockClient = { name: 'query-client' };
jest.mock('@tanstack/react-query', () => ({ ...jest.requireActual('@tanstack/react-query'), useQueryClient: () => mockClient }));

const mockShowActionSheet = jest.fn();
jest.mock('@/lib/action-sheet', () => ({ showActionSheet: (options: unknown) => mockShowActionSheet(options) }));

const mockModerate = jest.fn();
jest.mock('@/features/messaging/moderation', () => ({ useMessageModeration: () => mockModerate }));

const mockSendFriendRequest = jest.fn();
let mockFriends: { id: string }[] | undefined;
let mockFriendRequests: { userId: string }[] | undefined;
jest.mock('@/features/social/friend-queries', () => ({
  useFriends: () => ({ data: mockFriends }),
  useFriendRequests: () => ({ data: mockFriendRequests }),
  useSendFriendRequest: () => ({ mutate: mockSendFriendRequest }),
}));

const mockSend = jest.fn();
const mockMarkRead = jest.fn();
const mockSetFlag = jest.fn();
const mockDelete = jest.fn();
const mockDiscard = jest.fn();
const mockFetchNextPage = jest.fn();
const mockRefetchMessages = jest.fn();
const mockRefetchConversations = jest.fn();
let mockConversations: Record<string, unknown>;
let mockMessages: Record<string, unknown>;

jest.mock('@/features/messaging/queries', () => ({
  useConversations: () => ({ refetch: mockRefetchConversations, ...mockConversations }),
  useMessages: () => ({ refetch: mockRefetchMessages, fetchNextPage: mockFetchNextPage, ...mockMessages }),
  useSendMessage: () => ({ mutate: mockSend }),
  useMarkConversationRead: () => ({ mutate: mockMarkRead }),
  useSetConversationFlag: () => ({ mutate: mockSetFlag }),
  useDeleteMessage: () => ({ mutate: mockDelete }),
  discardPendingMessage: (...args: unknown[]) => mockDiscard(...args),
}));

/** Mittag eines Tages, vor `daysAgo` Tagen: stabil gegenüber Uhrzeit und Zeitzone des Testlaufs. */
function noon(daysAgo: number) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(12, 0, 0, 0);
  return date.toISOString();
}

/** Daten der Nachrichtenabfrage; die Nachrichten stehen wie vom Server neueste zuerst. */
function pages(...messages: ReturnType<typeof message>[]) {
  return { pages: [{ messages, nextCursor: null }], pageParams: [null] };
}

const direct = conversation({ id: 'c1' });
const group = conversation({
  id: 'c1',
  type: 'group',
  name: 'Harz-Tour',
  participants: [participant({ id: 'u1', name: 'Jyn Berg' }), participant({ id: 'u2', name: 'Mira Berg' }), participant({ id: 'u3', name: 'Jonas Fels' })],
});

beforeEach(() => {
  jest.clearAllMocks();
  mockBlocked = new Set();
  mockFlag = { enabled: true, isLoading: false };
  routerMock.params.current = { id: 'c1' };
  mockFriends = [];
  mockFriendRequests = [];
  mockConversations = { data: [direct], isLoading: false, isError: false };
  mockMessages = {
    data: pages(
      message({ id: 'm2', senderId: 'u1', content: 'Passt, bis dann', createdAt: noon(0) }),
      message({ id: 'm1', senderId: 'u2', content: 'Wollen wir Samstag los?', createdAt: noon(1) }),
    ),
    isLoading: false,
    isError: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
  };
});

type Sheet = { cancelLabel: string; actions: { label: string; destructive?: boolean; onPress: () => void }[] };
const lastSheet = () => mockShowActionSheet.mock.calls.at(-1)?.[0] as Sheet;

describe('ThreadScreen', () => {
  describe('Anzeige', () => {
    it('zeigt die Nachrichten mit Tagestrennern', async () => {
      await renderScreen(<ThreadScreen />);
      expect(screen.getByText('Passt, bis dann')).toBeTruthy();
      expect(screen.getByText('Wollen wir Samstag los?')).toBeTruthy();
      expect(screen.getByText('Today')).toBeTruthy();
      expect(screen.getByText('Yesterday')).toBeTruthy();
    });

    it('zeigt in einer Gruppe den Namen des Absenders über fremden Nachrichten', async () => {
      mockConversations = { data: [group], isLoading: false, isError: false };
      mockMessages = { ...mockMessages, data: pages(message({ id: 'm5', senderId: 'u3', content: 'Ich bring das Tarp mit', createdAt: noon(0) }), message({ id: 'm4', senderId: 'u1', content: 'Wer nimmt das Zelt?', createdAt: noon(0) })) };
      await renderScreen(<ThreadScreen />);
      expect(screen.getByText('Jonas Fels')).toBeTruthy();
      // Eigene Nachrichten tragen keinen Namen.
      expect(screen.queryByText('Jyn Berg')).toBeNull();
    });

    it('zeigt in einer Zweier-Unterhaltung keine Absendernamen', async () => {
      await renderScreen(<ThreadScreen />);
      expect(screen.queryByText('Mira Berg')).toBeNull();
    });

    it('blendet Nachrichten blockierter Absender aus', async () => {
      mockConversations = { data: [group], isLoading: false, isError: false };
      mockMessages = { ...mockMessages, data: pages(message({ id: 'm5', senderId: 'u3', content: 'Blockierter Beitrag', createdAt: noon(0) }), message({ id: 'm4', senderId: 'u2', content: 'Sichtbar', createdAt: noon(0) })) };
      mockBlocked = new Set(['u3']);
      await renderScreen(<ThreadScreen />);
      expect(screen.queryByText('Blockierter Beitrag')).toBeNull();
      expect(screen.getByText('Sichtbar')).toBeTruthy();
    });

    it('sagt bei einer leeren Unterhaltung "Say hello"', async () => {
      mockMessages = { ...mockMessages, data: pages() };
      await renderScreen(<ThreadScreen />);
      expect(screen.getByText('Say hello')).toBeTruthy();
      expect(screen.getByTestId('message-input')).toBeTruthy();
    });

    it('zeigt beim Laden Platzhalter statt Nachrichten', async () => {
      mockMessages = { ...mockMessages, data: undefined, isLoading: true };
      await renderScreen(<ThreadScreen />);
      expect(screen.getByLabelText('Loading...')).toBeTruthy();
      expect(screen.queryByTestId('message-input')).toBeNull();
    });

    it('sagt, wenn die Unterhaltung nicht (mehr) existiert, und führt zurück', async () => {
      mockConversations = { data: [], isLoading: false, isError: false };
      await renderScreen(<ThreadScreen />);
      expect(screen.getByText('Conversation not found')).toBeTruthy();
      await fireEvent.press(screen.getByText('Back'));
      expect(routerMock.router.back).toHaveBeenCalledTimes(1);
    });

    it('zeigt bei einem Ladefehler eine Meldung und lädt beides neu', async () => {
      mockMessages = { ...mockMessages, data: undefined, isError: true };
      await renderScreen(<ThreadScreen />);
      expect(screen.getByText('The conversation could not be loaded')).toBeTruthy();
      await fireEvent.press(screen.getByText('Try again'));
      expect(mockRefetchConversations).toHaveBeenCalledTimes(1);
      expect(mockRefetchMessages).toHaveBeenCalledTimes(1);
    });

    it('leitet zur Community um, wenn der Schalter "messaging" aus ist', async () => {
      mockFlag = { enabled: false, isLoading: false };
      await renderScreen(<ThreadScreen />);
      expect(screen.getByText('weiter-zu-/community')).toBeTruthy();
      expect(screen.queryByTestId('message-input')).toBeNull();
    });
  });

  describe('Gelesen melden', () => {
    it('meldet beim Öffnen als gelesen, wenn es Ungelesenes gibt', async () => {
      mockConversations = { data: [{ ...direct, unread: 3 }], isLoading: false, isError: false };
      await renderScreen(<ThreadScreen />);
      expect(mockMarkRead).toHaveBeenCalledWith('c1');
    });

    it('meldet nichts, wenn alles gelesen ist', async () => {
      await renderScreen(<ThreadScreen />);
      expect(mockMarkRead).not.toHaveBeenCalled();
    });
  });

  describe('Senden', () => {
    async function type(text: string) {
      await fireEvent.changeText(screen.getByTestId('message-input'), text);
    }

    it('sendet den bereinigten Text an den Gesprächspartner und leert das Feld', async () => {
      await renderScreen(<ThreadScreen />);
      await type('  Bin dabei!  ');
      await fireEvent.press(screen.getByTestId('message-send'));
      expect(mockSend).toHaveBeenCalledWith({ content: 'Bin dabei!', recipientId: 'u2' }, expect.any(Object));
      expect(screen.getByTestId('message-input').props.value).toBe('');
    });

    it('sendet in Gruppen ohne Prüfung eines Gesprächspartners', async () => {
      mockConversations = { data: [group], isLoading: false, isError: false };
      await renderScreen(<ThreadScreen />);
      await type('Hallo zusammen');
      await fireEvent.press(screen.getByTestId('message-send'));
      expect(mockSend).toHaveBeenCalledWith({ content: 'Hallo zusammen', recipientId: null }, expect.any(Object));
    });

    it('sendet nichts, solange das Feld leer ist', async () => {
      await renderScreen(<ThreadScreen />);
      await type('   ');
      await fireEvent.press(screen.getByTestId('message-send'));
      expect(mockSend).not.toHaveBeenCalled();
    });

    it('sagt, wenn der Empfänger keine Nachrichten annimmt', async () => {
      await renderScreen(<ThreadScreen />);
      await type('Hallo');
      await fireEvent.press(screen.getByTestId('message-send'));
      await act(async () => (mockSend.mock.calls[0][1] as { onError: (e: unknown) => void }).onError(new MessagingError('not_allowed')));
      expect(screen.getByText('You cannot send messages to this person.')).toBeTruthy();
    });

    it('meldet andere Sendefehler allgemein und räumt den Hinweis beim nächsten Senden weg', async () => {
      await renderScreen(<ThreadScreen />);
      await type('Hallo');
      await fireEvent.press(screen.getByTestId('message-send'));
      await act(async () => (mockSend.mock.calls[0][1] as { onError: (e: unknown) => void }).onError(new Error('netz')));
      expect(screen.getByText('The message could not be sent. Please try again.')).toBeTruthy();

      await type('Nochmal');
      await fireEvent.press(screen.getByTestId('message-send'));
      expect(screen.queryByText('The message could not be sent. Please try again.')).toBeNull();
    });

    it('ersetzt bei blockiertem Gesprächspartner das Eingabefeld durch einen Hinweis', async () => {
      mockBlocked = new Set(['u2']);
      await renderScreen(<ThreadScreen />);
      expect(screen.getByText('You blocked this person. You can unblock them in Settings to write again.')).toBeTruthy();
      expect(screen.queryByTestId('message-input')).toBeNull();
    });
  });

  describe('Gescheiterte und wartende Nachrichten', () => {
    beforeEach(() => {
      mockMessages = {
        ...mockMessages,
        data: pages(
          message({ id: 'pending-1', senderId: 'u1', content: 'Hängt', status: 'failed', createdAt: noon(0) }),
          message({ id: 'pending-2', senderId: 'u1', content: 'Unterwegs', status: 'sending', createdAt: noon(0) }),
        ),
      };
    });

    it('sendet eine gescheiterte Nachricht per Tipp mit derselben Kennung erneut', async () => {
      await renderScreen(<ThreadScreen />);
      expect(screen.getByText('Not sent. Tap to try again.')).toBeTruthy();
      await fireEvent.press(screen.getByTestId('message-pending-1'));
      expect(mockSend).toHaveBeenCalledWith({ content: 'Hängt', tempId: 'pending-1', recipientId: 'u2' }, expect.any(Object));
    });

    it('bietet bei langem Druck auf eine gescheiterte Nachricht Erneut senden und Verwerfen', async () => {
      await renderScreen(<ThreadScreen />);
      await fireEvent(screen.getByTestId('message-pending-1'), 'longPress');
      const sheet = lastSheet();
      expect(sheet.actions.map((a) => a.label)).toEqual(['Send again', 'Discard']);
      expect(sheet.actions[1].destructive).toBe(true);

      sheet.actions[0].onPress();
      expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ tempId: 'pending-1' }), expect.any(Object));

      sheet.actions[1].onPress();
      expect(mockDiscard).toHaveBeenCalledWith(mockClient, 'u1', 'c1', 'pending-1');
    });

    it('zeigt für eine Nachricht, die gerade gesendet wird, keine Optionen', async () => {
      await renderScreen(<ThreadScreen />);
      expect(screen.getByText('Sending…')).toBeTruthy();
      await fireEvent(screen.getByTestId('message-pending-2'), 'longPress');
      expect(mockShowActionSheet).not.toHaveBeenCalled();
    });

    it('zeigt für eine lokal wartende Nachricht ohne Fehlerstatus keine Optionen', async () => {
      mockMessages = { ...mockMessages, data: pages(message({ id: 'pending-9', senderId: 'u1', content: 'Noch lokal', status: 'sent', createdAt: noon(0) })) };
      await renderScreen(<ThreadScreen />);
      await fireEvent(screen.getByTestId('message-pending-9'), 'longPress');
      expect(mockShowActionSheet).not.toHaveBeenCalled();
    });
  });

  describe('Optionen für gesendete Nachrichten', () => {
    it('bietet bei eigenen Nachrichten Löschen für mich und für alle', async () => {
      await renderScreen(<ThreadScreen />);
      await fireEvent(screen.getByTestId('message-m2'), 'longPress');
      const sheet = lastSheet();
      expect(sheet.actions.map((a) => a.label)).toEqual(['Delete for me', 'Delete for everyone']);
      expect(sheet.actions.map((a) => Boolean(a.destructive))).toEqual([false, true]);

      sheet.actions[0].onPress();
      expect(mockDelete).toHaveBeenLastCalledWith({ messageId: 'm2', forAll: false }, expect.any(Object));
      sheet.actions[1].onPress();
      expect(mockDelete).toHaveBeenLastCalledWith({ messageId: 'm2', forAll: true }, expect.any(Object));
    });

    it('bietet bei fremden Nachrichten Löschen für mich und Melden', async () => {
      await renderScreen(<ThreadScreen />);
      await fireEvent(screen.getByTestId('message-m1'), 'longPress');
      const sheet = lastSheet();
      expect(sheet.actions.map((a) => a.label)).toEqual(['Delete for me', 'Report message']);

      sheet.actions[1].onPress();
      expect(mockModerate).toHaveBeenCalledWith({ userId: 'u2', userName: 'Mira Berg', messageId: 'm1' });
    });

    it('meldet einen Fehler beim Löschen', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await renderScreen(<ThreadScreen />);
      await fireEvent(screen.getByTestId('message-m2'), 'longPress');
      lastSheet().actions[0].onPress();
      (mockDelete.mock.calls[0][1] as { onError: () => void }).onError();
      expect(alert).toHaveBeenCalledWith('That did not work. Please try again.');
      alert.mockRestore();
    });

    it('bietet bei Nachrichten ohne Absender (gelöschtes Konto) nur Löschen für mich', async () => {
      mockMessages = { ...mockMessages, data: pages(message({ id: 'm7', senderId: null, content: 'Von früher', createdAt: noon(0) })) };
      await renderScreen(<ThreadScreen />);
      await fireEvent(screen.getByTestId('message-m7'), 'longPress');
      expect(lastSheet().actions.map((a) => a.label)).toEqual(['Delete for me']);
    });
  });

  describe('Kopfzeile', () => {
    it('schaltet die Unterhaltung stumm und wieder laut', async () => {
      await renderScreen(<ThreadScreen />);
      await fireEvent.press(screen.getByLabelText('Mute'));
      expect(mockSetFlag).toHaveBeenLastCalledWith({ conversationId: 'c1', flag: { is_muted: true } }, expect.any(Object));
    });

    it('bietet bei einer stummen Unterhaltung das Laut-Schalten an', async () => {
      mockConversations = { data: [{ ...direct, muted: true }], isLoading: false, isError: false };
      await renderScreen(<ThreadScreen />);
      await fireEvent.press(screen.getByLabelText('Unmute'));
      expect(mockSetFlag).toHaveBeenLastCalledWith({ conversationId: 'c1', flag: { is_muted: false } }, expect.any(Object));
    });

    it('archiviert und kehrt danach zur Liste zurück', async () => {
      await renderScreen(<ThreadScreen />);
      await fireEvent.press(screen.getByLabelText('Archive'));
      expect(mockSetFlag).toHaveBeenLastCalledWith({ conversationId: 'c1', flag: { is_archived: true } }, expect.any(Object));
      (mockSetFlag.mock.calls[0][1] as { onSuccess: () => void }).onSuccess();
      expect(routerMock.router.back).toHaveBeenCalledTimes(1);
    });

    it('bleibt beim Zurückholen aus dem Archiv in der Unterhaltung', async () => {
      mockConversations = { data: [{ ...direct, archived: true }], isLoading: false, isError: false };
      await renderScreen(<ThreadScreen />);
      await fireEvent.press(screen.getByLabelText('Move to inbox'));
      expect(mockSetFlag).toHaveBeenLastCalledWith({ conversationId: 'c1', flag: { is_archived: false } }, expect.any(Object));
      (mockSetFlag.mock.calls[0][1] as { onSuccess: () => void }).onSuccess();
      expect(routerMock.router.back).not.toHaveBeenCalled();
    });

    it('meldet einen Fehler beim Umschalten', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      await renderScreen(<ThreadScreen />);
      await fireEvent.press(screen.getByLabelText('Mute'));
      (mockSetFlag.mock.calls[0][1] as { onError: () => void }).onError();
      expect(alert).toHaveBeenCalledWith('That did not work. Please try again.');
      alert.mockRestore();
    });

    it('meldet oder blockiert den Gesprächspartner in einer Zweier-Unterhaltung', async () => {
      await renderScreen(<ThreadScreen />);
      await fireEvent.press(screen.getByLabelText('Report Mira Berg'));
      expect(mockModerate).toHaveBeenCalledWith({ userId: 'u2', userName: 'Mira Berg' });
    });

    describe('Freundschaftsanfrage', () => {
      it('bietet "Als Freund hinzufügen" an und schickt die Anfrage an den Gesprächspartner', async () => {
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
        await renderScreen(<ThreadScreen />);
        await fireEvent.press(screen.getByLabelText('Add as friend'));
        expect(mockSendFriendRequest).toHaveBeenCalledWith('u2', expect.any(Object));
        (mockSendFriendRequest.mock.calls[0][1] as { onSuccess: () => void }).onSuccess();
        expect(alert).toHaveBeenCalledWith('Friend request sent.');
        alert.mockRestore();
      });

      it('übersetzt die Antworten des Servers', async () => {
        const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
        await renderScreen(<ThreadScreen />);
        await fireEvent.press(screen.getByLabelText('Add as friend'));
        const { onError } = mockSendFriendRequest.mock.calls[0][1] as { onError: (error: unknown) => void };
        onError(new FriendError('no_message_exchange'));
        onError(new FriendError('already_friends'));
        onError(new FriendError('request_already_sent'));
        onError(new FriendError('unknown'));
        onError(new Error('netz'));
        expect(alert.mock.calls.map((call) => call[0])).toEqual([
          'Exchange a few messages first, then you can send a friend request.',
          'You are already friends.',
          'You already sent a friend request.',
          'The friend request could not be sent. Please try again.',
          'The friend request could not be sent. Please try again.',
        ]);
        alert.mockRestore();
      });

      it('bietet es nicht an, wenn man schon befreundet ist', async () => {
        mockFriends = [{ id: 'u2' }];
        await renderScreen(<ThreadScreen />);
        expect(screen.queryByLabelText('Add as friend')).toBeNull();
      });

      it('bietet es nicht an, solange eine Anfrage an die Person offen ist', async () => {
        mockFriendRequests = [{ userId: 'u2' }];
        await renderScreen(<ThreadScreen />);
        expect(screen.queryByLabelText('Add as friend')).toBeNull();
      });

      it('bietet es nicht an, bevor Freunde und Anfragen geladen sind, und nicht in Gruppen', async () => {
        mockFriends = undefined;
        await renderScreen(<ThreadScreen />);
        expect(screen.queryByLabelText('Add as friend')).toBeNull();
      });

      it('bietet es in Gruppen nicht an', async () => {
        mockConversations = { data: [group], isLoading: false, isError: false };
        await renderScreen(<ThreadScreen />);
        expect(screen.queryByLabelText('Add as friend')).toBeNull();
      });
    });

    it('bietet in Gruppen kein Melden des "Partners" an', async () => {
      mockConversations = { data: [group], isLoading: false, isError: false };
      await renderScreen(<ThreadScreen />);
      expect(screen.queryByLabelText(/^Report /)).toBeNull();
    });
  });

  describe('Ältere Nachrichten', () => {
    it('lädt beim Scrollen zum Anfang die nächste Seite, solange es eine gibt', async () => {
      mockMessages = { ...mockMessages, hasNextPage: true };
      await renderScreen(<ThreadScreen />);
      await fireEvent(screen.getByTestId('message-list'), 'endReached');
      expect(mockFetchNextPage).toHaveBeenCalledTimes(1);
    });

    it('lädt nicht nach, wenn es nichts Älteres gibt', async () => {
      await renderScreen(<ThreadScreen />);
      await fireEvent(screen.getByTestId('message-list'), 'endReached');
      expect(mockFetchNextPage).not.toHaveBeenCalled();
    });

    it('lädt nicht doppelt, solange eine Seite kommt', async () => {
      mockMessages = { ...mockMessages, hasNextPage: true, isFetchingNextPage: true };
      await renderScreen(<ThreadScreen />);
      await fireEvent(screen.getByTestId('message-list'), 'endReached');
      expect(mockFetchNextPage).not.toHaveBeenCalled();
    });

    it('lädt nach einem Fehler nicht von selbst neu, bietet aber einen Tipp zum Wiederholen', async () => {
      mockMessages = { ...mockMessages, hasNextPage: true, isFetchNextPageError: true };
      await renderScreen(<ThreadScreen />);
      await fireEvent(screen.getByTestId('message-list'), 'endReached');
      expect(mockFetchNextPage).not.toHaveBeenCalled();

      await fireEvent.press(screen.getByText('Older messages could not be loaded. Tap to try again.'));
      expect(mockFetchNextPage).toHaveBeenCalledTimes(1);
    });
  });
});
