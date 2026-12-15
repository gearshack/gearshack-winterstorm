import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useRelativeTime } from '@/features/community/time';
import { fontFamily, radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { notificationIcon, type AppNotification } from '../notifications';

/** Text der Benachrichtigung: für feste Meldungen des Servers die Übersetzung der App, sonst der Text des Servers. */
export function useNotificationText(): (notification: AppNotification) => string {
  const { t } = useTranslation();
  return (notification) => (notification.kind === 'friend_request' || notification.kind === 'friend_accepted' ? t(`notifications.kinds.${notification.kind}`) : notification.message);
}

export interface NotificationRowProps {
  notification: AppNotification;
  onPress: (notification: AppNotification) => void;
  onLongPress: (notification: AppNotification) => void;
}

/** Eine Zeile der Benachrichtigungen: Symbol, Text, Zeit und ein Punkt, solange sie ungelesen ist. */
export const NotificationRow = memo(function NotificationRow({ notification, onPress, onLongPress }: NotificationRowProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const relative = useRelativeTime();
  const text = useNotificationText()(notification);
  const time = notification.createdAt ? relative(notification.createdAt) : '';
  const unread = !notification.isRead;

  return (
    <Pressable
      testID={`notification-${notification.id}`}
      accessibilityRole="button"
      accessibilityLabel={[unread ? t('notifications.unread') : null, text, time].filter(Boolean).join(', ')}
      accessibilityHint={t('notifications.rowHint')}
      onPress={() => onPress(notification)}
      onLongPress={() => onLongPress(notification)}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? palette.surfaceMuted : palette.surface, borderColor: palette.border }]}>
      <View style={[styles.iconCircle, { backgroundColor: palette.primaryTint }]}>
        <Icon name={notificationIcon(notification.kind)} size={18} color={palette.primary} />
      </View>
      <View style={styles.text}>
        <Text variant="body" numberOfLines={4} style={unread ? { fontFamily: fontFamily.sansSemiBold } : undefined}>
          {text}
        </Text>
        {time ? (
          <Text variant="caption" tone="muted">
            {time}
          </Text>
        ) : null}
      </View>
      {unread ? <View testID={`notification-dot-${notification.id}`} style={[styles.dot, { backgroundColor: palette.primary }]} /> : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, minHeight: 64 },
  iconCircle: { width: 36, height: 36, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xxs },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
