import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { Icon } from './icon';
import { Text } from './text';

export interface FormSectionProps extends PropsWithChildren {
  title?: string;
}

/** Gruppe zusammengehöriger Felder mit Überschrift. */
export function FormSection({ title, children }: FormSectionProps) {
  const palette = usePalette();
  return (
    <View style={styles.section}>
      {title ? (
        <Text variant="overline" tone="muted">
          {title}
        </Text>
      ) : null}
      <View style={[styles.group, { backgroundColor: palette.surface, borderColor: palette.border }]}>{children}</View>
    </View>
  );
}

export interface SelectRowProps {
  label: string;
  /** Aktueller Wert als Text. Leer: Platzhalter. */
  value?: string | null;
  placeholder?: string;
  onPress: () => void;
  error?: string;
  trailing?: ReactNode;
  testID?: string;
}

/** Zeile, die eine Auswahl öffnet (Kategorie, Datum, …). */
export function SelectRow({ label, value, placeholder, onPress, error, trailing, testID }: SelectRowProps) {
  const palette = usePalette();
  return (
    <View style={styles.fieldWrapper}>
      <Text variant="bodySm" style={styles.label}>
        {label}
      </Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: value || placeholder }}
        onPress={onPress}
        style={({ pressed }) => [
          styles.selectRow,
          {
            backgroundColor: pressed ? palette.surfaceMuted : palette.inputBackground,
            borderColor: error ? palette.destructive : palette.border,
          },
        ]}>
        <Text variant="body" tone={value ? 'heading' : 'muted'} numberOfLines={1} style={styles.flex}>
          {value || placeholder || ''}
        </Text>
        {trailing ?? <Icon name="chevron" size={14} color={palette.textMuted} />}
      </Pressable>
      {error ? (
        <Text variant="caption" tone="destructive" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export interface SwitchRowProps {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  testID?: string;
}

export function SwitchRow({ label, value, onValueChange, testID }: SwitchRowProps) {
  const palette = usePalette();
  return (
    <View style={styles.switchRow}>
      <Text variant="body" style={styles.flex}>
        {label}
      </Text>
      <Switch
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onValueChange={onValueChange}
        trackColor={{ true: palette.primary, false: palette.border }}
      />
    </View>
  );
}

export interface SegmentedProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Wahl zwischen wenigen Werten (Zustand, Status). */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  const palette = usePalette();
  return (
    <View style={styles.fieldWrapper}>
      <Text variant="bodySm" style={styles.label}>
        {label}
      </Text>
      <View accessibilityRole="radiogroup" style={[styles.segmented, { backgroundColor: palette.surfaceMuted }]}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={option.label}
              onPress={() => onChange(option.value)}
              style={[styles.segment, selected && { backgroundColor: palette.background }]}>
              <Text variant="bodySm" tone={selected ? 'heading' : 'muted'} numberOfLines={1}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  group: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: spacing.md, gap: spacing.md },
  fieldWrapper: { gap: spacing.xs },
  label: { fontWeight: '500' },
  flex: { flex: 1 },
  selectRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  switchRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 3, gap: 3 },
  segment: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md - 2, paddingHorizontal: spacing.xs },
});
