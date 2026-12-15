import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { Icon } from './icon';
import { Text } from './text';

export interface StepperProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  /** Beschriftung der Schaltflächen für Screenreader. */
  decreaseLabel: string;
  increaseLabel: string;
  testID?: string;
}

/** Zähler mit Minus und Plus. Die Schaltflächen sind 44 dp groß; der Wert wird für VoiceOver als einstellbar gemeldet. */
export function Stepper({ label, value, min = 1, max = 999, onChange, decreaseLabel, increaseLabel, testID }: StepperProps) {
  const palette = usePalette();
  const canDecrease = value > min;
  const canIncrease = value < max;

  function step(delta: number) {
    const next = Math.min(max, Math.max(min, value + delta));
    if (next === value) return;
    void Haptics.selectionAsync();
    onChange(next);
  }

  return (
    <View
      testID={testID}
      style={styles.row}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value, text: String(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment' ? 1 : -1)}>
      <Text variant="body" style={styles.label}>
        {label}
      </Text>
      <View style={[styles.control, { backgroundColor: palette.surfaceMuted }]}>
        <Pressable
          testID={testID ? `${testID}-decrease` : undefined}
          accessibilityRole="button"
          accessibilityLabel={decreaseLabel}
          accessibilityState={{ disabled: !canDecrease }}
          disabled={!canDecrease}
          hitSlop={4}
          onPress={() => step(-1)}
          style={styles.button}>
          <Icon name="minus" size={16} color={canDecrease ? palette.text : palette.border} />
        </Pressable>
        <Text variant="monoData" tone="heading" style={styles.value} accessibilityElementsHidden>
          {value}
        </Text>
        <Pressable
          testID={testID ? `${testID}-increase` : undefined}
          accessibilityRole="button"
          accessibilityLabel={increaseLabel}
          accessibilityState={{ disabled: !canIncrease }}
          disabled={!canIncrease}
          hitSlop={4}
          onPress={() => step(1)}
          style={styles.button}>
          <Icon name="add" size={16} color={canIncrease ? palette.text : palette.border} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  label: { flex: 1 },
  control: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  value: { minWidth: 36, textAlign: 'center' },
});
