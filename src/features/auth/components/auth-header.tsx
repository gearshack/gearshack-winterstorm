import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { radius, spacing } from '@/theme/tokens';

export interface AuthHeaderProps {
  title: string;
  subtitle?: string;
}

// Die Wortbild-Grafik hat schwarze Konturen. Auf hellem Grund gezeigt, bleibt sie auch im Dark Mode lesbar.
const LOGO_BACKGROUND = '#fdfaf4';

export function AuthHeader({ title, subtitle }: AuthHeaderProps) {
  return (
    <View style={styles.root}>
      <View style={styles.logoBox}>
        <Image
          source={require('@/assets/images/logo-mark.png')}
          contentFit="contain"
          style={styles.logo}
          accessibilityIgnoresInvertColors
          accessible={false}
        />
      </View>
      <Text variant="displayLg">{title}</Text>
      {subtitle ? (
        <Text variant="body" tone="muted">
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  logoBox: {
    alignSelf: 'flex-start',
    backgroundColor: LOGO_BACKGROUND,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  logo: { width: 96, height: 58 },
});
