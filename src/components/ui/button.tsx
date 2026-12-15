import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { fontFamily, radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { Text } from './text';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  loading?: boolean;
  disabled?: boolean;
  /** Optionales Symbol links vom Titel (z. B. Google-Logo). */
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Mindesthöhe 48 dp: erfüllt Apples Vorgabe von 44 pt für Tippflächen. */
export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  style,
  testID,
}: ButtonProps) {
  const palette = usePalette();
  const inactive = disabled || loading;

  const background =
    variant === 'primary' ? palette.primary : variant === 'destructive' ? palette.destructive : variant === 'secondary' ? palette.surface : 'transparent';
  const borderColor = variant === 'secondary' ? palette.border : 'transparent';
  const labelColor = variant === 'primary' || variant === 'destructive' ? palette.onPrimary : variant === 'ghost' ? palette.primary : palette.text;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: background, borderColor, opacity: inactive ? 0.6 : 1 },
        pressed && variant === 'primary' && { backgroundColor: palette.primaryPressed },
        pressed && variant === 'destructive' && { opacity: 0.85 },
        pressed && (variant === 'secondary' || variant === 'ghost') && { backgroundColor: palette.surfaceMuted },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <View style={styles.content}>
          {icon}
          <Text variant="subheading" style={{ color: labelColor, fontFamily: fontFamily.sansSemiBold }}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
