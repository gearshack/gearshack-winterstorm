import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export interface CardProps extends PropsWithChildren {
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Fläche für gruppierte Inhalte. Mit `onPress` wird sie zur Schaltfläche mit Druck-Rückmeldung. */
export function Card({ children, onPress, onLongPress, accessibilityLabel, accessibilityHint, style, testID }: CardProps) {
  const palette = usePalette();
  const base = [styles.card, { backgroundColor: palette.surface, borderColor: palette.border }];

  if (!onPress && !onLongPress) {
    return (
      <View testID={testID} style={[base, style]}>
        {children}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [base, pressed && { backgroundColor: palette.surfaceMuted }, style]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
});
