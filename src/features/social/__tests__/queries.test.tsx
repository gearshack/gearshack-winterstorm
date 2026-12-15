import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { friend, friendRequest, notification, notificationRow, requestRow } from '@/test/social-fixtures';
import { calls, resetSupabaseMock, setResult } from '@/test/supabase-mock';

import { FriendError } from '../friends';
import { friendKeys, useFriendRequests, useFriends, useRemoveFriend, useRespondToFriendRequest, useSendFriendRequest, useWithdrawFriendRequest } from '../friend-queries';
import { notificationKeys, useDeleteNotification, useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications, useUnreadNotificationCount } from '../notification-queries';
import { privacyKeys, usePrivacySettings, useUpdatePrivacy } from '../privacy-queries';

jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));
jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test/supabase-mock').clientModule);

const clients: QueryClient[] = [];
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper };
}

const called = (method: string) => calls.filter((call) => call.method === method).map((call) => call.args);

beforeEach(() => resetSupabaseMock());
afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

describe('Benachrichtigungen', () => {
  describe('useNotifications', () => {
    it('lädt die neuesten eigenen Benachrichtigungen', async () => {
      const { wrapper } = setup();
      setResult('notifications', { data: [notificationRow({ id: 'a' }), notificationRow({ id: 'b', is_read: true })], error: null });
      const { result, unmount } = await renderHook(() => useNotifications(), { wrapper });
      await waitFor(() => expect(result.current.data).toHaveLength(2));
      expect(called('notifications.eq')).toContainEqual(['user_id', 'u1']);
      expect(called('notifications.order')).toContainEqual(['created_at', { ascending: false }]);
      expect(called('notifications.limit')).toContainEqual([100]);
      expect(result.current.data?.[1].isRead).toBe(true);
      await unmount();
    });

    it('meldet einen Fehler', async () => {
      const { wrapper } = setup();
      setResult('notifications', { data: null, error: { message: 'kaputt' } });
      const { result, unmount } = await renderHook(() => useNotifications(), { wrapper });
      await waitFor(() => expect(result.current.isError).toBe(true));
      await unmount();
    });
  });

  describe('useUnreadNotificationCount', () => {
    it('zählt ungelesene Zeilen des Nutzers', async () => {
      const { wrapper } = setup();
      setResult('notifications', { data: null, error: null, count: 7 });
      const { result, unmount } = await renderHook(() => useUnreadNotificationCount(), { wrapper });
      await waitFor(() => expect(result.current).toBe(7));
      expect(called('notifications.select')).toContainEqual(['id', { count: 'exact', head: true }]);
      expect(called('notifications.eq')).toEqual(expect.arrayContaining([['user_id', 'u1'], ['is_read', false]]));
      await unmount();
    });

    it('zeigt bei einem Fehler oder fehlender Zahl null', async () => {
      const { wrapper } = setup();
      setResult('notifications', { data: null, error: { message: 'kaputt' } });
      const { result, unmount } = await renderHook(() => useUnreadNotificationCount(), { wrapper });
      await waitFor(() => expect(called('notifications.select')).toHaveLength(1));
      expect(result.current).toBe(0);
      await unmount();
    });
  });

  describe('Ändern', () => {
    const key = notificationKeys.list('u1');
    const seed = (client: QueryClient) => client.setQueryData(key, [notification({ id: 'a' }), notification({ id: 'b' })]);

    it('markiert eine als gelesen: sofort in der Liste, gespeichert mit Kennung und Nutzer', async () => {
      const { client, wrapper } = setup();
      seed(client);
      setResult('notifications', { data: null, error: null });
      const { result, unmount } = await renderHook(() => useMarkNotificationRead(), { wrapper });
      await act(async () => result.current.mutate('a'));
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(client.getQueryData<{ id: string; isRead: boolean }[]>(key)?.map((n) => n.isRead)).toEqual([true, false]);
      expect(called('notifications.update')).toContainEqual([{ is_read: true }]);
      expect(called('notifications.eq')).toEqual(expect.arrayContaining([['id', 'a'], ['user_id', 'u1']]));
      await unmount();
    });

    it('stellt bei einem Fehler den alten Stand wieder her', async () => {
      const { client, wrapper } = setup();
      seed(client);
      setResult('notifications', { data: null, error: { message: 'kaputt' } });
      const { result, unmount } = await renderHook(() => useMarkNotificationRead(), { wrapper });
      await act(async () => result.current.mutate('a'));
      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(client.getQueryData<{ isRead: boolean }[]>(key)?.[0].isRead).toBe(false);
      await unmount();
    });

    it('markiert alle ungelesenen als gelesen', async () => {
      const { client, wrapper } = setup();
      seed(client);
      setResult('notifications', { data: null, error: null });
      const { result, unmount } = await renderHook(() => useMarkAllNotificationsRead(), { wrapper });
      await act(async () => result.current.mutate());
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(client.getQueryData<{ isRead: boolean }[]>(key)?.every((n) => n.isRead)).toBe(true);
      expect(called('notifications.eq')).toEqual(expect.arrayContaining([['user_id', 'u1'], ['is_read', false]]));
      await unmount();
    });

    it('löscht eine Benachrichtigung und nimmt sie sofort aus der Liste', async () => {
      const { client, wrapper } = setup();
      seed(client);
      setResult('notifications', { data: null, error: null });
      const { result, unmount } = await renderHook(() => useDeleteNotification(), { wrapper });
      await act(async () => result.current.mutate('a'));
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(client.getQueryData<{ id: string }[]>(key)?.map((n) => n.id)).toEqual(['b']);
      expect(called('notifications.delete')).toHaveLength(1);
      expect(called('notifications.eq')).toEqual(expect.arrayContaining([['id', 'a'], ['user_id', 'u1']]));
      await unmount();
    });

    it('stellt eine gelöschte Benachrichtigung bei einem Fehler wieder her', async () => {
      const { client, wrapper } = setup();
      seed(client);
      setResult('notifications', { data: null, error: { message: 'kaputt' } });
      const { result, unmount } = await renderHook(() => useDeleteNotification(), { wrapper });
      await act(async () => result.current.mutate('a'));
      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(client.getQueryData<{ id: string }[]>(key)).toHaveLength(2);
      await unmount();
    });
  });
});

describe('Freunde', () => {
  describe('useFriends', () => {
    it('lädt Freundschaften und ergänzt Namen aus der öffentlichen Ansicht', async () => {
      const { wrapper } = setup();
      setResult('friendships', { data: [{ user_id: 'u1', friend_id: 'u2', created_at: '2026-11-01T00:00:00Z' }], error: null });
      setResult('v_profiles_public', { data: [{ id: 'u2', display_name: 'Mira Berg', avatar_url: 'https://x/m.png' }], error: null });
      const { result, unmount } = await renderHook(() => useFriends(), { wrapper });
      await waitFor(() => expect(result.current.data).toHaveLength(1));
      expect(result.current.data?.[0]).toEqual({ id: 'u2', name: 'Mira Berg', avatar: 'https://x/m.png', since: '2026-11-01T00:00:00Z' });
      expect(called('friendships.or')).toContainEqual(['user_id.eq.u1,friend_id.eq.u1']);
      expect(called('v_profiles_public.in')).toContainEqual(['id', ['u2']]);
      await unmount();
    });

    it('fragt ohne Freunde keine Profile ab und lädt bei enabled=false nichts', async () => {
      const { wrapper } = setup();
      setResult('friendships', { data: [], error: null });
      const { result, unmount } = await renderHook(() => useFriends(), { wrapper });
      await waitFor(() => expect(result.current.data).toEqual([]));
      expect(called('v_profiles_public.select')).toHaveLength(0);
      await unmount();

      resetSupabaseMock();
      const off = await renderHook(() => useFriends(false), { wrapper });
      expect(calls).toHaveLength(0);
      await off.unmount();
    });

    it('meldet einen Fehler der Freundschaften', async () => {
      const { wrapper } = setup();
      setResult('friendships', { data: null, error: { message: 'kaputt' } });
      const { result, unmount } = await renderHook(() => useFriends(), { wrapper });
      await waitFor(() => expect(result.current.isError).toBe(true));
      await unmount();
    });
  });

  describe('useFriendRequests', () => {
    it('lädt offene Anfragen beider Richtungen mit Namen', async () => {
      const { wrapper } = setup();
      setResult('friend_requests', { data: [requestRow({ id: 'in' }), requestRow({ id: 'out', sender_id: 'u1', recipient_id: 'u4' })], error: null });
      setResult('v_profiles_public', { data: [{ id: 'u3', display_name: 'Jonas Fels', avatar_url: null }], error: null });
      const { result, unmount } = await renderHook(() => useFriendRequests(), { wrapper });
      await waitFor(() => expect(result.current.data).toHaveLength(2));
      expect(called('friend_requests.eq')).toContainEqual(['status', 'pending']);
      expect(result.current.data?.[0]).toMatchObject({ id: 'in', direction: 'incoming', name: 'Jonas Fels' });
      expect(result.current.data?.[1]).toMatchObject({ id: 'out', direction: 'outgoing', name: null });
      await unmount();
    });
  });

  describe('Funktionen des Servers', () => {
    it('nimmt eine Anfrage an und lädt Freunde, Anfragen und Benachrichtigungen neu', async () => {
      const { client, wrapper } = setup();
      const invalidate = jest.spyOn(client, 'invalidateQueries');
      setResult('rpc:respond_to_friend_request', { data: { success: true, accepted: true }, error: null });
      const { result, unmount } = await renderHook(() => useRespondToFriendRequest(), { wrapper });
      await act(async () => result.current.mutate({ requestId: 'r1', accept: true }));
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(calls).toContainEqual({ method: 'rpc.respond_to_friend_request', args: [{ p_request_id: 'r1', p_accept: true }] });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: friendKeys.all('u1') });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: notificationKeys.all('u1') });
      await unmount();
    });

    it('lehnt eine Anfrage ab', async () => {
      const { wrapper } = setup();
      setResult('rpc:respond_to_friend_request', { data: { success: true, accepted: false }, error: null });
      const { result, unmount } = await renderHook(() => useRespondToFriendRequest(), { wrapper });
      await act(async () => result.current.mutate({ requestId: 'r1', accept: false }));
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(calls).toContainEqual({ method: 'rpc.respond_to_friend_request', args: [{ p_request_id: 'r1', p_accept: false }] });
      await unmount();
    });

    it('meldet, wenn die Anfrage nicht mehr da ist', async () => {
      const { wrapper } = setup();
      setResult('rpc:respond_to_friend_request', { data: { success: false, error: 'request_not_found' }, error: null });
      const { result, unmount } = await renderHook(() => useRespondToFriendRequest(), { wrapper });
      await act(async () => result.current.mutate({ requestId: 'r1', accept: true }));
      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error).toBeInstanceOf(FriendError);
      expect((result.current.error as FriendError).code).toBe('request_not_found');
      await unmount();
    });

    it('schickt eine Anfrage ohne Nachricht', async () => {
      const { wrapper } = setup();
      setResult('rpc:send_friend_request', { data: { success: true, request_id: 'r9' }, error: null });
      const { result, unmount } = await renderHook(() => useSendFriendRequest(), { wrapper });
      await act(async () => result.current.mutate('u2'));
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(calls).toContainEqual({ method: 'rpc.send_friend_request', args: [{ p_recipient_id: 'u2', p_message: null }] });
      await unmount();
    });

    it('reicht Fehler des Servers als FriendError weiter und Fehler des Aufrufs unverändert', async () => {
      const { wrapper } = setup();
      setResult('rpc:send_friend_request', { data: { success: false, error: 'no_message_exchange' }, error: null });
      const first = await renderHook(() => useSendFriendRequest(), { wrapper });
      await act(async () => first.result.current.mutate('u2'));
      await waitFor(() => expect(first.result.current.isError).toBe(true));
      expect((first.result.current.error as FriendError).code).toBe('no_message_exchange');
      await first.unmount();

      setResult('rpc:send_friend_request', { data: null, error: { message: 'netz' } });
      const second = await renderHook(() => useSendFriendRequest(), { wrapper });
      await act(async () => second.result.current.mutate('u2'));
      await waitFor(() => expect(second.result.current.isError).toBe(true));
      expect(second.result.current.error).toEqual({ message: 'netz' });
      await second.unmount();
    });
  });

  describe('Zurückziehen und Entfernen', () => {
    it('zieht nur eine eigene, offene Anfrage zurück und nimmt sie sofort aus der Liste', async () => {
      const { client, wrapper } = setup();
      client.setQueryData(friendKeys.requests('u1'), [friendRequest({ id: 'r1', direction: 'outgoing' }), friendRequest({ id: 'r2' })]);
      setResult('friend_requests', { data: null, error: null });
      const { result, unmount } = await renderHook(() => useWithdrawFriendRequest(), { wrapper });
      await act(async () => result.current.mutate('r1'));
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(called('friend_requests.delete')).toHaveLength(1);
      expect(called('friend_requests.eq')).toEqual(expect.arrayContaining([['id', 'r1'], ['sender_id', 'u1'], ['status', 'pending']]));
      expect(client.getQueryData<{ id: string }[]>(friendKeys.requests('u1'))?.map((r) => r.id)).toEqual(['r2']);
      await unmount();
    });

    it('meldet einen Fehler beim Zurückziehen', async () => {
      const { wrapper } = setup();
      setResult('friend_requests', { data: null, error: { message: 'kaputt' } });
      const { result, unmount } = await renderHook(() => useWithdrawFriendRequest(), { wrapper });
      await act(async () => result.current.mutate('r1'));
      await waitFor(() => expect(result.current.isError).toBe(true));
      await unmount();
    });

    it('beendet eine Freundschaft in kanonischer Reihenfolge und nimmt den Freund aus der Liste', async () => {
      const { client, wrapper } = setup();
      client.setQueryData(friendKeys.list('u1'), [friend({ id: 'u2' }), friend({ id: 'u5' })]);
      setResult('friendships', { data: null, error: null });
      const { result, unmount } = await renderHook(() => useRemoveFriend(), { wrapper });
      await act(async () => result.current.mutate('U0'));
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      // "u0" < "u1": der Freund steht in der Tabelle vorn.
      expect(called('friendships.eq')).toEqual([['user_id', 'u0'], ['friend_id', 'u1']]);

      await act(async () => result.current.mutate('u2'));
      await waitFor(() => expect(client.getQueryData<{ id: string }[]>(friendKeys.list('u1'))?.map((f) => f.id)).toEqual(['u5']));
      await unmount();
    });

    it('meldet einen Fehler beim Beenden', async () => {
      const { wrapper } = setup();
      setResult('friendships', { data: null, error: { message: 'kaputt' } });
      const { result, unmount } = await renderHook(() => useRemoveFriend(), { wrapper });
      await act(async () => result.current.mutate('u2'));
      await waitFor(() => expect(result.current.isError).toBe(true));
      await unmount();
    });
  });
});

describe('Privatsphäre', () => {
  it('lädt die eigenen Einstellungen', async () => {
    const { wrapper } = setup();
    setResult('profiles', { data: { messaging_privacy: 'friends_only', discoverable: false }, error: null });
    const { result, unmount } = await renderHook(() => usePrivacySettings(), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual({ messagingPrivacy: 'friends_only', discoverable: false }));
    expect(called('profiles.select')).toContainEqual(['messaging_privacy, discoverable']);
    expect(called('profiles.eq')).toContainEqual(['id', 'u1']);
    await unmount();
  });

  it('speichert eine Änderung und zeigt sie sofort', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(privacyKeys.detail('u1'), { messagingPrivacy: 'everyone', discoverable: true });
    setResult('profiles', { data: null, error: null });
    const { result, unmount } = await renderHook(() => useUpdatePrivacy(), { wrapper });
    await act(async () => result.current.mutate({ messaging_privacy: 'nobody' }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(called('profiles.update')).toContainEqual([{ messaging_privacy: 'nobody' }]);
    expect(called('profiles.eq')).toContainEqual(['id', 'u1']);
    await unmount();
  });

  it('stellt bei einem Fehler den alten Stand wieder her', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(privacyKeys.detail('u1'), { messagingPrivacy: 'everyone', discoverable: true });
    setResult('profiles', { data: null, error: { message: 'kaputt' } });
    const { result, unmount } = await renderHook(() => useUpdatePrivacy(), { wrapper });
    await act(async () => result.current.mutate({ discoverable: false }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(client.getQueryData(privacyKeys.detail('u1'))).toEqual({ messagingPrivacy: 'everyone', discoverable: true });
    await unmount();
  });
});
