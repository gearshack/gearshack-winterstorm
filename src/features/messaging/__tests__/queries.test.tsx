import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { conversation, conversationRow, message, messageRow } from '@/test/messaging-fixtures';
import { calls, channels, removedChannels, resetSupabaseMock, setResult } from '@/test/supabase-mock';

import { MessagingError, MESSAGES_PAGE_SIZE, type Conversation, type MessagesData } from '../messaging';
import {
  discardPendingMessage,
  messagingKeys,
  useConversations,
  useDeleteMessage,
  useMarkConversationRead,
  useMessages,
  useMessagingRealtime,
  useReportUser,
  useSendMessage,
  useSetConversationFlag,
  useStartConversation,
  useUnreadTotal,
  useUserSearch,
} from '../queries';

jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));
jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test/supabase-mock').clientModule);

const clients: QueryClient[] = [];
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper };
}

const messagesKey = messagingKeys.messages('u1', 'c1');
const conversationsKey = messagingKeys.conversations('u1');

beforeEach(() => resetSupabaseMock());
afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

describe('useConversations', () => {
  it('ruft die Datenbankfunktion mit der eigenen Kennung auf und ordnet die Zeilen zu', async () => {
    const { wrapper } = setup();
    setResult('rpc:get_user_conversations', { data: [conversationRow()], error: null });
    const { result, unmount } = await renderHook(() => useConversations(), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(calls).toContainEqual({ method: 'rpc.get_user_conversations', args: [{ p_user_id: 'u1', p_include_archived: true }] });
    expect(result.current.data?.[0]).toMatchObject({ id: 'c1', unread: 2 });
    await unmount();
  });

  it('meldet einen Fehler der Funktion', async () => {
    const { wrapper } = setup();
    setResult('rpc:get_user_conversations', { data: null, error: { message: 'kaputt' } });
    const { result, unmount } = await renderHook(() => useConversations(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    await unmount();
  });
});

describe('useUnreadTotal', () => {
  it('summiert die Zähler nicht stummgeschalteter Unterhaltungen', async () => {
    const { wrapper } = setup();
    setResult('conversation_participants', { data: [{ unread_count: 2 }, { unread_count: 3 }, { unread_count: null }], error: null });
    const { result, unmount } = await renderHook(() => useUnreadTotal(true), { wrapper });
    await waitFor(() => expect(result.current).toBe(5));
    expect(calls).toContainEqual({ method: 'conversation_participants.eq', args: ['is_muted', false] });
    await unmount();
  });

  it('fragt nichts ab und liefert 0, solange der Bereich aus ist', async () => {
    const { wrapper } = setup();
    const { result, unmount } = await renderHook(() => useUnreadTotal(false), { wrapper });
    expect(result.current).toBe(0);
    expect(calls).toHaveLength(0);
    await unmount();
  });
});

describe('useMessages', () => {
  it('lädt die neuesten Nachrichten und blättert nach Zeitstempel', async () => {
    const { wrapper } = setup();
    const full = Array.from({ length: MESSAGES_PAGE_SIZE }, (_, i) => messageRow({ id: `m${i}`, created_at: `2026-12-15T10:${String(59 - i).padStart(2, '0')}:00Z` }));
    setResult('messages', { data: full, error: null });
    const { result, unmount } = await renderHook(() => useMessages('c1'), { wrapper });
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(1));
    expect(calls).toContainEqual({ method: 'messages.eq', args: ['conversation_id', 'c1'] });
    expect(calls).toContainEqual({ method: 'messages.order', args: ['created_at', { ascending: false }] });
    expect(result.current.hasNextPage).toBe(true);

    setResult('messages', { data: [messageRow({ id: 'old', created_at: '2026-12-14T08:00:00Z' })], error: null });
    await act(async () => {
      await result.current.fetchNextPage();
    });
    const oldest = full.at(-1)!.created_at;
    expect(calls).toContainEqual({ method: 'messages.lt', args: ['created_at', oldest] });
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
    expect(result.current.hasNextPage).toBe(false);
    await unmount();
  });

  it('hat bei einer kurzen Seite keine weitere und überspringt unlesbare Zeilen', async () => {
    const { wrapper } = setup();
    setResult('messages', { data: [messageRow(), { kaputt: 1 }], error: null });
    const { result, unmount } = await renderHook(() => useMessages('c1'), { wrapper });
    await waitFor(() => expect(result.current.data?.pages[0].messages).toHaveLength(1));
    expect(result.current.hasNextPage).toBe(false);
    await unmount();
  });
});

describe('useSendMessage', () => {
  it('zeigt die Nachricht sofort und ersetzt sie durch die gespeicherte', async () => {
    const { client, wrapper } = setup();
    client.setQueryData<MessagesData>(messagesKey, { pages: [{ messages: [message({ id: 'a' })], nextCursor: null }], pageParams: [null] });
    setResult('messages', { data: messageRow({ id: 'real', sender_id: 'u1', content: 'Hi' }), error: null });
    const { result, unmount } = await renderHook(() => useSendMessage('c1'), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ content: 'Hi' });
    });
    const stored = client.getQueryData<MessagesData>(messagesKey)!.pages[0].messages;
    expect(stored.map((m) => m.id)).toEqual(['real', 'a']);
    expect(stored[0].status).toBe('sent');
    const insert = calls.find((call) => call.method === 'messages.insert');
    expect(insert?.args[0]).toEqual({ conversation_id: 'c1', sender_id: 'u1', content: 'Hi', message_type: 'text' });
    expect(client.getQueryState(conversationsKey)).toBeUndefined();
    await unmount();
  });

  it('zeigt die Nachricht schon während des Sendens mit Status "sending"', async () => {
    const { client, wrapper } = setup();
    let during: ReturnType<typeof message>[] | undefined;
    setResult('rpc:can_message_user', () => {
      during = client.getQueryData<MessagesData>(messagesKey)?.pages[0].messages;
      return { data: true, error: null };
    });
    setResult('messages', { data: messageRow({ id: 'real', sender_id: 'u1', content: 'Hi' }), error: null });
    const { result, unmount } = await renderHook(() => useSendMessage('c1'), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ content: 'Hi', recipientId: 'u2' });
    });
    expect(during).toHaveLength(1);
    expect(during?.[0]).toMatchObject({ content: 'Hi', status: 'sending', senderId: 'u1' });
    expect(during?.[0].id.startsWith('pending-')).toBe(true);
    await unmount();
  });

  it('prüft vor dem Senden an ein Gegenüber, ob es erlaubt ist', async () => {
    const { client, wrapper } = setup();
    setResult('rpc:can_message_user', { data: true, error: null });
    setResult('messages', { data: messageRow({ id: 'real', sender_id: 'u1' }), error: null });
    const { result, unmount } = await renderHook(() => useSendMessage('c1'), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ content: 'Hi', recipientId: 'u2' });
    });
    expect(calls).toContainEqual({ method: 'rpc.can_message_user', args: [{ p_sender_id: 'u1', p_recipient_id: 'u2' }] });
    expect(client.getQueryData<MessagesData>(messagesKey)!.pages[0].messages[0].id).toBe('real');
    await unmount();
  });

  it('lehnt ab, wenn die Datenbank es nicht erlaubt, und lässt die Nachricht als gescheitert stehen', async () => {
    const { client, wrapper } = setup();
    setResult('rpc:can_message_user', { data: false, error: null });
    const { result, unmount } = await renderHook(() => useSendMessage('c1'), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ content: 'Hi', recipientId: 'u2' })).rejects.toBeInstanceOf(MessagingError);
    });
    expect(calls.some((call) => call.method === 'messages.insert')).toBe(false);
    const stored = client.getQueryData<MessagesData>(messagesKey)!.pages[0].messages;
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ content: 'Hi', status: 'failed', senderId: 'u1' });
    await unmount();
  });

  it('kann eine gescheiterte Nachricht mit derselben Kennung erneut senden', async () => {
    const { client, wrapper } = setup();
    setResult('messages', { data: null, error: { message: 'offline' } });
    const { result, unmount } = await renderHook(() => useSendMessage('c1'), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ content: 'Hi' })).rejects.toEqual({ message: 'offline' });
    });
    const failed = client.getQueryData<MessagesData>(messagesKey)!.pages[0].messages[0];
    expect(failed.status).toBe('failed');

    setResult('messages', { data: messageRow({ id: 'real', sender_id: 'u1', content: 'Hi' }), error: null });
    await act(async () => {
      await result.current.mutateAsync({ content: 'Hi', tempId: failed.id });
    });
    const stored = client.getQueryData<MessagesData>(messagesKey)!.pages[0].messages;
    expect(stored.map((m) => m.id)).toEqual(['real']);
    await unmount();
  });

  it('verwirft eine gescheiterte Nachricht auf Wunsch', async () => {
    const { client, wrapper } = setup();
    setResult('messages', { data: null, error: { message: 'offline' } });
    const { result, unmount } = await renderHook(() => useSendMessage('c1'), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ content: 'Hi' })).rejects.toBeTruthy();
    });
    const failed = client.getQueryData<MessagesData>(messagesKey)!.pages[0].messages[0];
    discardPendingMessage(client, 'u1', 'c1', failed.id);
    expect(client.getQueryData<MessagesData>(messagesKey)!.pages[0].messages).toEqual([]);
    await unmount();
  });
});

describe('useDeleteMessage', () => {
  function seeded() {
    const ctx = setup();
    ctx.client.setQueryData<MessagesData>(messagesKey, { pages: [{ messages: [message({ id: 'a', senderId: 'u1' }), message({ id: 'b' })], nextCursor: null }], pageParams: [null] });
    return ctx;
  }

  it('löscht für alle nur eigene Nachrichten und entfernt sie aus der Anzeige', async () => {
    const { client, wrapper } = seeded();
    const { result, unmount } = await renderHook(() => useDeleteMessage('c1'), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ messageId: 'a', forAll: true });
    });
    expect(calls).toContainEqual({ method: 'messages.update', args: [{ deletion_state: 'deleted_for_all' }] });
    expect(calls).toContainEqual({ method: 'messages.eq', args: ['sender_id', 'u1'] });
    expect(client.getQueryData<MessagesData>(messagesKey)!.pages[0].messages.map((m) => m.id)).toEqual(['b']);
    await unmount();
  });

  it('löscht für mich über message_deletions', async () => {
    const { client, wrapper } = seeded();
    const { result, unmount } = await renderHook(() => useDeleteMessage('c1'), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ messageId: 'b', forAll: false });
    });
    expect(calls).toContainEqual({ method: 'message_deletions.insert', args: [{ message_id: 'b', user_id: 'u1' }] });
    expect(client.getQueryData<MessagesData>(messagesKey)!.pages[0].messages.map((m) => m.id)).toEqual(['a']);
    await unmount();
  });

  it('wertet "schon gelöscht" als erledigt, reicht andere Fehler weiter und lässt die Anzeige dann unverändert', async () => {
    const { client, wrapper } = seeded();
    const { result, unmount } = await renderHook(() => useDeleteMessage('c1'), { wrapper });
    setResult('message_deletions', { data: null, error: { code: '23505' } });
    await act(async () => {
      await expect(result.current.mutateAsync({ messageId: 'b', forAll: false })).resolves.toBeUndefined();
    });
    setResult('messages', { data: null, error: { code: '42501', message: 'rls' } });
    await act(async () => {
      await expect(result.current.mutateAsync({ messageId: 'a', forAll: true })).rejects.toEqual({ code: '42501', message: 'rls' });
    });
    expect(client.getQueryData<MessagesData>(messagesKey)!.pages[0].messages.map((m) => m.id)).toEqual(['a']);
    await unmount();
  });
});

describe('useMarkConversationRead', () => {
  it('setzt den Zähler zurück und lädt das Zeichen am Tab neu', async () => {
    const { client, wrapper } = setup();
    client.setQueryData<Conversation[]>(conversationsKey, [conversation({ unread: 3 })]);
    client.setQueryData(messagingKeys.unread('u1'), 3);
    const { result, unmount } = await renderHook(() => useMarkConversationRead(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync('c1');
    });
    expect(calls).toContainEqual({ method: 'rpc.reset_unread_count', args: [{ p_conversation_id: 'c1', p_user_id: 'u1' }] });
    expect(client.getQueryData<Conversation[]>(conversationsKey)![0].unread).toBe(0);
    expect(client.getQueryState(messagingKeys.unread('u1'))?.isInvalidated).toBe(true);
    await unmount();
  });
});

describe('useSetConversationFlag', () => {
  it('schaltet stumm und zeigt es sofort', async () => {
    const { client, wrapper } = setup();
    client.setQueryData<Conversation[]>(conversationsKey, [conversation()]);
    const { result, unmount } = await renderHook(() => useSetConversationFlag(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ conversationId: 'c1', flag: { is_muted: true } });
    });
    expect(calls).toContainEqual({ method: 'conversation_participants.update', args: [{ is_muted: true }] });
    expect(calls).toContainEqual({ method: 'conversation_participants.eq', args: ['user_id', 'u1'] });
    expect(client.getQueryData<Conversation[]>(conversationsKey)![0].muted).toBe(true);
    await unmount();
  });

  it('kehrt bei einem Fehler zum alten Stand zurück', async () => {
    const { client, wrapper } = setup();
    client.setQueryData<Conversation[]>(conversationsKey, [conversation({ archived: false })]);
    setResult('conversation_participants', { data: null, error: { message: 'rls' } });
    const { result, unmount } = await renderHook(() => useSetConversationFlag(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ conversationId: 'c1', flag: { is_archived: true } })).rejects.toBeTruthy();
    });
    expect(client.getQueryData<Conversation[]>(conversationsKey)![0].archived).toBe(false);
    await unmount();
  });
});

describe('useUserSearch', () => {
  it('fragt erst ab zwei Zeichen und ordnet die Treffer zu', async () => {
    const { wrapper } = setup();
    setResult('rpc:search_users_with_block_status', {
      data: [
        { id: 'u2', display_name: 'Mira Berg', avatar_url: null, can_message: true },
        { id: 'u3', display_name: null, avatar_url: null, can_message: false },
        { kaputt: true },
      ],
      error: null,
    });
    const short = await renderHook(() => useUserSearch(' m '), { wrapper });
    expect(short.result.current.fetchStatus).toBe('idle');
    await short.unmount();

    const { result, unmount } = await renderHook(() => useUserSearch(' mi '), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    expect(calls).toContainEqual({ method: 'rpc.search_users_with_block_status', args: [{ p_query: 'mi', p_current_user_id: 'u1', p_limit: 20 }] });
    expect(result.current.data).toEqual([
      { id: 'u2', name: 'Mira Berg', avatar: null, canMessage: true },
      { id: 'u3', name: '–', avatar: null, canMessage: false },
    ]);
    await unmount();
  });
});

describe('useStartConversation', () => {
  it('prüft die Erlaubnis, öffnet die Unterhaltung und lädt die Liste neu', async () => {
    const { client, wrapper } = setup();
    client.setQueryData<Conversation[]>(conversationsKey, []);
    setResult('rpc:can_message_user', { data: true, error: null });
    setResult('rpc:get_or_create_direct_conversation', { data: 'c9', error: null });
    const { result, unmount } = await renderHook(() => useStartConversation(), { wrapper });
    let id = '';
    await act(async () => {
      id = await result.current.mutateAsync('u2');
    });
    expect(id).toBe('c9');
    expect(calls).toContainEqual({ method: 'rpc.get_or_create_direct_conversation', args: [{ p_user1: 'u1', p_user2: 'u2' }] });
    expect(client.getQueryState(conversationsKey)?.isInvalidated).toBe(true);
    await unmount();
  });

  it('legt nichts an, wenn Sperre oder Privatsphäre es verbieten', async () => {
    const { wrapper } = setup();
    setResult('rpc:can_message_user', { data: false, error: null });
    const { result, unmount } = await renderHook(() => useStartConversation(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync('u2')).rejects.toBeInstanceOf(MessagingError);
    });
    expect(calls.some((call) => call.method === 'rpc.get_or_create_direct_conversation')).toBe(false);
    await unmount();
  });

  it('meldet einen Fehler der Funktion', async () => {
    const { wrapper } = setup();
    setResult('rpc:can_message_user', { data: true, error: null });
    setResult('rpc:get_or_create_direct_conversation', { data: null, error: { message: 'kaputt' } });
    const { result, unmount } = await renderHook(() => useStartConversation(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync('u2')).rejects.toEqual({ message: 'kaputt' });
    });
    await unmount();
  });
});

describe('useReportUser', () => {
  it('meldet einen Nutzer mit und ohne Nachricht', async () => {
    const { wrapper } = setup();
    const { result, unmount } = await renderHook(() => useReportUser(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ reportedUserId: 'u2', messageId: 'm1', reason: 'spam' });
      await result.current.mutateAsync({ reportedUserId: 'u2', reason: 'harassment' });
    });
    const inserts = calls.filter((call) => call.method === 'user_reports.insert').map((call) => call.args[0]);
    expect(inserts).toEqual([
      { reporter_id: 'u1', reported_user_id: 'u2', message_id: 'm1', reason: 'spam' },
      { reporter_id: 'u1', reported_user_id: 'u2', message_id: null, reason: 'harassment' },
    ]);
    await unmount();
  });
});

describe('useMessagingRealtime', () => {
  it('abonniert Nachrichten und die eigene Teilnahme, lädt bei Meldungen neu und räumt auf', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(conversationsKey, []);
    client.setQueryData(messagingKeys.unread('u1'), 0);
    client.setQueryData(messagesKey, { pages: [], pageParams: [] });
    const { unmount } = await renderHook(() => useMessagingRealtime(true), { wrapper });

    expect(channels).toHaveLength(1);
    expect(channels[0].subscribed).toBe(true);
    const [onMessages, onParticipation] = channels[0].handlers;
    expect(onMessages.filter).toMatchObject({ event: '*', table: 'messages' });
    expect(onParticipation.filter).toMatchObject({ table: 'conversation_participants', filter: 'user_id=eq.u1' });

    onMessages.callback({ new: { conversation_id: 'c1' } });
    expect(client.getQueryState(conversationsKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(messagingKeys.unread('u1'))?.isInvalidated).toBe(true);
    expect(client.getQueryState(messagesKey)?.isInvalidated).toBe(true);

    await unmount();
    expect(removedChannels).toHaveLength(1);
  });

  it('abonniert nichts, solange der Bereich aus ist', async () => {
    const { wrapper } = setup();
    const { unmount } = await renderHook(() => useMessagingRealtime(false), { wrapper });
    expect(channels).toHaveLength(0);
    await unmount();
  });
});
