import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { Button } from './button';
import { Icon, type IconName } from './icon';
import { Text } from './text';

export interface EmptyStateProps {
  icon: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, title, message, actionLabel, onAction }: EmptyStateProps) {
  const palette = usePalette();
  return (
    <View style={styles.wrapper}>
      <View style={[styles.iconCircle, { backgroundColor: palette.primaryTint }]}>
        <Icon name={icon} size={30} color={palette.primary} />
      </View>
      <Text variant="heading" style={styles.centered}>
        {title}
      </Text>
      {message ? (
        <Text variant="body" tone="muted" style={styles.centered}>
          {message}
        </Text>
      ) : null}
      {actionLabel && onAction ? <Button title={actionLabel} onPress={onAction} style={styles.action} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xl, paddingVertical: spacing.xxl },
  iconCircle: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  centered: { textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: spacing.md },
});
