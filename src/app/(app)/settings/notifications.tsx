import * as WebBrowser from 'expo-web-browser';
import { router, Stack } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { NotificationRow } from '@/features/social/components/notification-row';
import { useDeleteNotification, useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from '@/features/social/notification-queries';
import { countUnread, notificationTarget, NOTIFICATIONS_LIMIT, type AppNotification } from '@/features/social/notifications';
import { showActionSheet } from '@/lib/action-sheet';
import { env } from '@/lib/env';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

/** Benachrichtigungen: Liste der neuesten, Antippen öffnet das Ziel und markiert als gelesen, langer Druck bietet Löschen. */
export default function NotificationsScreen() {
  const { t } = useTranslation();
  const palette = usePalette();
  const { data, isLoading, isError, refetch, isRefetching } = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const remove = useDeleteNotification();

  const list = useMemo(() => data ?? [], [data]);
  const unread = countUnread(list);
  const failed = useCallback(() => Alert.alert(t('notifications.failed')), [t]);

  const open = useCallback(
    (notification: AppNotification) => {
      if (!notification.isRead) markRead.mutate(notification.id, { onError: failed });
      const target = notificationTarget(notification);
      if (target?.type === 'route') router.push(target.href);
      else if (target?.type === 'web') void WebBrowser.openBrowserAsync(`${env.apiUrl}${target.path}`);
    },
    [markRead, failed],
  );

  const showOptions = useCallback(
    (notification: AppNotification) =>
      showActionSheet({
        cancelLabel: t('common.cancel'),
        actions: [
          ...(notification.isRead ? [] : [{ label: t('notifications.markRead'), onPress: () => markRead.mutate(notification.id, { onError: failed }) }]),
          { label: t('notifications.delete'), destructive: true, onPress: () => remove.mutate(notification.id, { onError: failed }) },
        ],
      }),
    [t, markRead, remove, failed],
  );

  let empty;
  if (isLoading) {
    empty = (
      <LoadingGroup style={styles.skeletons}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} height={64} />
        ))}
      </LoadingGroup>
    );
  } else if (isError && !data) {
    empty = <EmptyState icon="warning" title={t('notifications.error.title')} message={t('notifications.error.message')} actionLabel={t('common.retry')} onAction={() => void refetch()} />;
  } else {
    empty = <EmptyState icon="bell" title={t('notifications.empty.title')} message={t('notifications.empty.message')} />;
  }

  return (
    <>
      <Stack.Screen options={{ title: t('notifications.title') }} />
      {unread > 0 ? (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button icon="checkmark.circle" accessibilityLabel={t('notifications.markAllRead')} onPress={() => markAllRead.mutate(undefined, { onError: failed })} />
        </Stack.Toolbar>
      ) : null}

      <FlatList
        testID="notification-list"
        data={list}
        keyExtractor={(notification) => notification.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={empty}
        ListFooterComponent={
          list.length >= NOTIFICATIONS_LIMIT ? (
            <Text variant="caption" tone="muted" style={styles.limit}>
              {t('notifications.limit', { items: String(NOTIFICATIONS_LIMIT) })}
            </Text>
          ) : undefined
        }
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={palette.primary} />}
        renderItem={({ item }) => <NotificationRow notification={item} onPress={open} onLongPress={showOptions} />}
      />
    </>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xxl, flexGrow: 1 },
  separator: { height: spacing.sm },
  skeletons: { gap: spacing.sm },
  limit: { textAlign: 'center', paddingVertical: spacing.md },
});
