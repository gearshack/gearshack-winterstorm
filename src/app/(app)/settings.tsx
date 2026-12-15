import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { signOut } from '@/features/auth/actions';
import { useSession } from '@/features/auth/session-provider';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const palette = usePalette();
  const { session } = useSession();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setSigningOut(true);
    setError(null);
    try {
      // Danach schaltet der Session-Guard im Root-Layout zurück auf die Anmeldung.
      await signOut();
    } catch {
      setError(t('settings.signOutError'));
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <Screen>
      <Text variant="displayLg">{t('nav.settings')}</Text>

      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text variant="overline" tone="muted">
          {t('settings.account')}
        </Text>
        <Text variant="bodySm" tone="muted">
          {t('settings.signedInAs')}
        </Text>
        <Text variant="subheading" selectable>
          {session?.user.email ?? '–'}
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text variant="overline" tone="muted">
          {t('settings.language')}
        </Text>
        <Text variant="bodySm">{t('settings.languageHint')}</Text>
        <Button variant="secondary" title={t('settings.openSystemSettings')} onPress={() => void Linking.openSettings()} />
      </View>

      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text variant="overline" tone="muted">
          {t('settings.about')}
        </Text>
        <Text variant="bodySm">
          {t('settings.version')} {Constants.expoConfig?.version ?? '–'}
        </Text>
      </View>

      {error ? <Notice tone="error" message={error} /> : null}
      <Button variant="secondary" title={t('nav.signOut')} onPress={handleSignOut} loading={signingOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
});
