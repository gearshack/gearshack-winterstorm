import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/use-user-id';
import { supabase } from '@/lib/supabase/client';

import {
  mapNotificationRows,
  markAllRead,
  markRead,
  NOTIFICATION_COLUMNS,
  NOTIFICATIONS_LIMIT,
  removeNotification,
  type AppNotification,
} from './notifications';

export const notificationKeys = {
  all: (userId: string) => ['notifications', userId] as const,
  list: (userId: string) => ['notifications', userId, 'list'] as const,
  unread: (userId: string) => ['notifications', userId, 'unread'] as const,
};

/** Die neuesten Benachrichtigungen des Nutzers (Tabelle `notifications`, Lesen nur eigener Zeilen). */
export function useNotifications() {
  const userId = useUserId();
  return useQuery({
    queryKey: notificationKeys.list(userId),
    queryFn: async (): Promise<AppNotification[]> => {
      const { data, error } = await supabase.from('notifications').select(NOTIFICATION_COLUMNS).eq('user_id', userId).order('created_at', { ascending: false }).limit(NOTIFICATIONS_LIMIT);
      if (error) throw error;
      return mapNotificationRows(data);
    },
  });
}

/**
 * Anzahl ungelesener Benachrichtigungen für die Zeile in den Einstellungen. Die Datenbank meldet neue Zeilen nicht per Echtzeit,
 * deshalb fragt die App beim Zurückkehren (siehe `queryClient`) und alle zwei Minuten nach, solange der Bildschirm sichtbar ist.
 */
export function useUnreadNotificationCount(): number {
  const userId = useUserId();
  const { data } = useQuery({
    queryKey: notificationKeys.unread(userId),
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_read', false);
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 30_000,
    refetchInterval: 120_000,
  });
  return data ?? 0;
}

/** Aktualisiert die Liste sofort; scheitert das Speichern, kehrt sie zum alten Stand zurück. Der Zähler wird danach neu geholt. */
function useOptimisticNotificationChange<Variables>(write: (userId: string, variables: Variables) => PromiseLike<{ error: unknown }>, apply: (list: AppNotification[], variables: Variables) => AppNotification[]) {
  const userId = useUserId();
  const client = useQueryClient();
  const key = notificationKeys.list(userId);
  return useMutation({
    mutationFn: async (variables: Variables): Promise<void> => {
      const { error } = await write(userId, variables);
      if (error) throw error;
    },
    onMutate: async (variables) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<AppNotification[]>(key);
      if (previous) client.setQueryData<AppNotification[]>(key, apply(previous, variables));
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
    },
    onSettled: () => client.invalidateQueries({ queryKey: notificationKeys.all(userId) }),
  });
}

export function useMarkNotificationRead() {
  return useOptimisticNotificationChange<string>(
    (userId, id) => supabase.from('notifications').update({ is_read: true }).eq('id', id).eq('user_id', userId),
    (list, id) => markRead(list, id),
  );
}

export function useMarkAllNotificationsRead() {
  return useOptimisticNotificationChange<void>(
    (userId) => supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false),
    (list) => markAllRead(list),
  );
}

export function useDeleteNotification() {
  return useOptimisticNotificationChange<string>(
    (userId, id) => supabase.from('notifications').delete().eq('id', id).eq('user_id', userId),
    (list, id) => removeNotification(list, id),
  );
}
