import { Children, type PropsWithChildren, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { Icon } from './icon';
import { Text } from './text';

export interface SettingsGroupProps extends PropsWithChildren {
  title?: string;
  /** Erklärung unter der Gruppe. */
  footer?: string;
}

/** Gruppe von Zeilen auf einer Fläche, getrennt durch feine Linien (wie die Einstellungen von iOS). */
export function SettingsGroup({ title, footer, children }: SettingsGroupProps) {
  const palette = usePalette();
  const rows = Children.toArray(children);
  return (
    <View style={styles.group}>
      {title ? (
        <Text variant="overline" tone="muted" style={styles.title}>
          {title}
        </Text>
      ) : null}
      <View style={[styles.surface, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        {rows.map((row, index) => (
          <View key={index}>
            {index > 0 ? <View style={[styles.separator, { backgroundColor: palette.border }]} /> : null}
            {row}
          </View>
        ))}
      </View>
      {footer ? (
        <Text variant="caption" tone="muted" style={styles.title}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

export interface SettingsRowProps {
  title: string;
  /** Aktueller Wert rechts, z. B. "kg". */
  value?: string;
  /** Ohne `onPress` ist die Zeile reine Anzeige (z. B. die Version). */
  onPress?: () => void;
  /** Zeigt den Pfeil, der eine weitere Ansicht ankündigt. Standard: an, wenn die Zeile antippbar ist. */
  chevron?: boolean;
  destructive?: boolean;
  leading?: ReactNode;
  accessibilityHint?: string;
  testID?: string;
}

/** Eine Zeile der Einstellungen. Mindesthöhe 48 dp. */
export function SettingsRow({ title, value, onPress, chevron, destructive = false, leading, accessibilityHint, testID }: SettingsRowProps) {
  const palette = usePalette();
  const showChevron = chevron ?? Boolean(onPress);
  const content = (
    <>
      {leading}
      <Text variant="body" tone={destructive ? 'destructive' : 'heading'} style={styles.rowTitle} numberOfLines={2}>
        {title}
      </Text>
      {value ? (
        <Text variant="body" tone="muted" numberOfLines={1} style={styles.value}>
          {value}
        </Text>
      ) : null}
      {showChevron ? <Icon name="chevron" size={14} color={palette.textMuted} /> : null}
    </>
  );

  if (!onPress) {
    return (
      <View testID={testID} accessible accessibilityLabel={value ? `${title}, ${value}` : title} style={styles.row}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={value ? `${title}, ${value}` : title}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: palette.surfaceMuted }]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  title: { paddingHorizontal: spacing.xs },
  surface: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: spacing.md },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  rowTitle: { flex: 1 },
  value: { flexShrink: 1, maxWidth: '55%', textAlign: 'right' },
});
