import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet } from 'react-native';

import { fontFamily, radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { Text } from './text';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress: () => void;
  testID?: string;
}

/** Filter-Chip. Mindesthöhe 36 dp plus hitSlop ergibt eine Tippfläche von mindestens 44 pt. */
export function Chip({ label, selected = false, onPress, testID }: ChipProps) {
  const palette = usePalette();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      hitSlop={4}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? palette.primary : palette.surface,
          borderColor: selected ? palette.primary : palette.border,
        },
      ]}>
      <Text
        variant="bodySm"
        style={{ color: selected ? palette.onPrimary : palette.textBody, fontFamily: fontFamily.sansMedium }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
