import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/use-user-id';
import { notificationKeys } from '@/features/social/notification-queries';
import { supabase } from '@/lib/supabase/client';

import {
  canonicalPair,
  mapFriendshipRows,
  mapRequestRows,
  parseFriendRpc,
  toFriends,
  toRequests,
  type Friend,
  type FriendRequest,
  type PublicProfile,
} from './friends';

export const friendKeys = {
  all: (userId: string) => ['friends', userId] as const,
  list: (userId: string) => ['friends', userId, 'list'] as const,
  requests: (userId: string) => ['friends', userId, 'requests'] as const,
};

/** Namen und Bilder aus der öffentlichen Profilansicht. Gelöschte Profile fehlen dort und bleiben ohne Namen. */
async function loadProfiles(ids: string[]): Promise<Map<string, PublicProfile>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase.from('v_profiles_public').select('id, display_name, avatar_url').in('id', ids);
  if (error) throw error;
  return new Map((data ?? []).map((p) => [p.id as string, { name: (p.display_name as string | null) ?? null, avatar: (p.avatar_url as string | null) ?? null }]));
}

/** Freunde (Tabelle `friendships`, Lesen nur eigener Zeilen), die neuesten zuerst. */
export function useFriends(enabled = true) {
  const userId = useUserId();
  return useQuery({
    queryKey: friendKeys.list(userId),
    enabled,
    queryFn: async (): Promise<Friend[]> => {
      const { data, error } = await supabase.from('friendships').select('user_id, friend_id, created_at').or(`user_id.eq.${userId},friend_id.eq.${userId}`).order('created_at', { ascending: false }).range(0, 499);
      if (error) throw error;
      const rows = mapFriendshipRows(data, userId);
      return toFriends(rows, await loadProfiles(rows.map((row) => row.id)));
    },
  });
}

/** Offene Freundschaftsanfragen: eingehende und selbst gesendete (abgelaufene fallen weg). */
export function useFriendRequests(enabled = true) {
  const userId = useUserId();
  return useQuery({
    queryKey: friendKeys.requests(userId),
    enabled,
    queryFn: async (): Promise<FriendRequest[]> => {
      const { data, error } = await supabase.from('friend_requests').select('id, sender_id, recipient_id, message, status, created_at, expires_at').eq('status', 'pending').order('created_at', { ascending: false }).range(0, 199);
      if (error) throw error;
      const rows = mapRequestRows(data, userId);
      return toRequests(rows, await loadProfiles([...new Set(rows.map((row) => row.userId))]));
    },
  });
}

/** Nimmt eine eingehende Anfrage an oder lehnt sie ab (`respond_to_friend_request`; die Funktion legt die Freundschaft an und benachrichtigt den Absender). */
export function useRespondToFriendRequest() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ requestId, accept }: { requestId: string; accept: boolean }): Promise<void> => {
      const { data, error } = await supabase.rpc('respond_to_friend_request', { p_request_id: requestId, p_accept: accept });
      if (error) throw error;
      parseFriendRpc(data);
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: friendKeys.all(userId) });
      void client.invalidateQueries({ queryKey: notificationKeys.all(userId) });
    },
  });
}

/**
 * Schickt eine Freundschaftsanfrage (`send_friend_request`). Der Server verlangt, dass beide schon Nachrichten ausgetauscht haben,
 * und lehnt Dubletten ab; das kommt als `FriendError` an.
 */
export function useSendFriendRequest() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (recipientId: string): Promise<void> => {
      const { data, error } = await supabase.rpc('send_friend_request', { p_recipient_id: recipientId, p_message: null });
      if (error) throw error;
      parseFriendRpc(data);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: friendKeys.requests(userId) }),
  });
}

/** Zieht eine eigene, noch offene Anfrage zurück (die Richtlinie der Tabelle erlaubt das Löschen nur dem Absender). */
export function useWithdrawFriendRequest() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (requestId: string): Promise<void> => {
      const { error } = await supabase.from('friend_requests').delete().eq('id', requestId).eq('sender_id', userId).eq('status', 'pending');
      if (error) throw error;
    },
    onSuccess: (_void, requestId) => {
      client.setQueryData<FriendRequest[]>(friendKeys.requests(userId), (current) => current?.filter((request) => request.id !== requestId));
      void client.invalidateQueries({ queryKey: friendKeys.requests(userId) });
    },
  });
}

/** Beendet eine Freundschaft still (der andere wird nicht benachrichtigt, wie im Web). Die Zeile liegt in kanonischer Reihenfolge. */
export function useRemoveFriend() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (friendId: string): Promise<void> => {
      const [first, second] = canonicalPair(userId, friendId);
      const { error } = await supabase.from('friendships').delete().eq('user_id', first).eq('friend_id', second);
      if (error) throw error;
    },
    onSuccess: (_void, friendId) => {
      client.setQueryData<Friend[]>(friendKeys.list(userId), (current) => current?.filter((friend) => friend.id !== friendId));
      void client.invalidateQueries({ queryKey: friendKeys.list(userId) });
    },
  });
}
