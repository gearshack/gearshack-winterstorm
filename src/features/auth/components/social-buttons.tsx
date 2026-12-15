import * as AppleAuthentication from 'expo-apple-authentication';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View, useColorScheme } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { isAppleSignInAvailable } from '../actions';

export interface SocialButtonsProps {
  onApple: () => void;
  onGoogle: () => void;
  disabled?: boolean;
  googleLoading?: boolean;
}

/**
 * Anmelden mit Apple (nativer Button, nur iOS) und Google. Apple steht oben und
 * ist mindestens so auffällig wie Google (App-Review-Richtlinie 4.8).
 */
export function SocialButtons({ onApple, onGoogle, disabled = false, googleLoading = false }: SocialButtonsProps) {
  const { t } = useTranslation();
  const scheme = useColorScheme();
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let active = true;
    void isAppleSignInAvailable().then((available) => {
      if (active) setAppleAvailable(available);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <View style={styles.root}>
      {appleAvailable ? (
        <View pointerEvents={disabled ? 'none' : 'auto'} style={{ opacity: disabled ? 0.6 : 1 }}>
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={
              scheme === 'dark'
                ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
            }
            cornerRadius={radius.md}
            style={styles.apple}
            onPress={onApple}
          />
        </View>
      ) : null}
      <Button
        variant="secondary"
        title={t('auth.googleButton')}
        onPress={onGoogle}
        disabled={disabled}
        loading={googleLoading}
        icon={<Image source={require('@/assets/images/google-g.png')} style={styles.googleIcon} accessible={false} />}
      />
    </View>
  );
}

export function OrDivider() {
  const { t } = useTranslation();
  const palette = usePalette();
  return (
    <View style={styles.divider} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.line, { backgroundColor: palette.border }]} />
      <Text variant="overline" tone="muted">
        {t('auth.orDivider')}
      </Text>
      <View style={[styles.line, { backgroundColor: palette.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  apple: { width: '100%', height: 48 },
  googleIcon: { width: 20, height: 20 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
});
