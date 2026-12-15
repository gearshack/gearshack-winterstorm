import { StyleSheet, View } from 'react-native';

import { fontFamily, radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { Text } from './text';

export interface BadgeProps {
  label: string;
  tone?: 'neutral' | 'primary' | 'accent';
}

/** Kleine Statusmarke (z. B. "Wunschliste"). */
export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const palette = usePalette();
  const background = tone === 'primary' ? palette.primaryTint : tone === 'accent' ? palette.accentTint : palette.surfaceMuted;
  const color = tone === 'primary' ? palette.primary : tone === 'accent' ? palette.accent : palette.textMuted;
  return (
    <View style={[styles.badge, { backgroundColor: background }]}>
      <Text variant="caption" style={{ color, fontFamily: fontFamily.sansSemiBold }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.full,
  },
});
