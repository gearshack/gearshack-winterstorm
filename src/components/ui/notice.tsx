import { StyleSheet, View } from 'react-native';

import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { Text } from './text';

export interface NoticeProps {
  tone: 'error' | 'info' | 'success';
  title?: string;
  message: string;
}

/** Hinweisbox für Fehler, Infos und Bestätigungen. Meldet sich bei Änderungen für VoiceOver an. */
export function Notice({ tone, title, message }: NoticeProps) {
  const palette = usePalette();
  const background = tone === 'error' ? palette.accentTint : tone === 'success' ? palette.primaryTint : palette.surface;
  const border = tone === 'error' ? palette.destructive : tone === 'success' ? palette.primary : palette.border;

  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.box, { backgroundColor: background, borderColor: border }]}>
      {title ? <Text variant="subheading">{title}</Text> : null}
      <Text variant="bodySm">{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
});
