import * as Haptics from 'expo-haptics';
import * as Linking from 'expo-linking';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { AccountError, DELETION_GRACE_DAYS, useDeleteAccount } from '@/features/profile/account';
import { spacing } from '@/theme/tokens';

/** Das Wort, das man zur Bestätigung eintippt (wie im Web, wo `confirmation` genau "DELETE" sein muss). */
export const DELETE_CONFIRMATION_WORD = 'DELETE';

/** Apples Seite zum Verwalten von Abos; eine Kontolöschung kündigt ein Abo nicht. */
const APPLE_SUBSCRIPTIONS_URL = 'https://apps.apple.com/account/subscriptions';

/**
 * Konto löschen (Apple 5.1.1 v). Das Konto wird zur Löschung vorgemerkt und nach 30 Tagen endgültig gelöscht; bis dahin lässt es
 * sich beim nächsten Anmelden wiederherstellen. Bestätigt wird durch Eintippen von DELETE, weil Nutzer mit Apple-, Google- oder
 * Magic-Link-Anmeldung kein Passwort haben.
 */
export default function DeleteAccountScreen() {
  const { t } = useTranslation();
  const remove = useDeleteAccount();
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);

  const confirmed = typed.trim().toUpperCase() === DELETE_CONFIRMATION_WORD;

  function ask() {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(t('settings.delete.confirmTitle'), t('settings.delete.confirmMessage', { days: DELETION_GRACE_DAYS }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.delete.confirmAction'), style: 'destructive', onPress: run },
    ]);
  }

  function run() {
    setError(null);
    // Danach meldet die Mutation ab; der Session-Guard im Root-Layout zeigt die Anmeldung.
    remove.mutate(undefined, {
      onError: (failure) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setError(failure instanceof AccountError ? t('settings.delete.errors.sanctioned') : t('settings.delete.errors.failed'));
      },
    });
  }

  return (
    <>
      <Stack.Screen options={{ title: t('settings.delete.title') }} />
      <ScrollView
        testID="delete-account-screen"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}>
        <Notice tone="info" title={t('settings.delete.noticeTitle', { days: DELETION_GRACE_DAYS })} message={t('settings.delete.notice', { days: DELETION_GRACE_DAYS })} />

        <View style={styles.block}>
          <Text variant="subheading">{t('settings.delete.whatTitle')}</Text>
          <Text variant="body" tone="muted">
            {t('settings.delete.what')}
          </Text>
        </View>

        <View style={styles.block}>
          <Text variant="subheading">{t('settings.delete.subscriptionTitle')}</Text>
          <Text variant="body" tone="muted">
            {t('settings.delete.subscription')}
          </Text>
          <Button variant="secondary" title={t('settings.delete.manageSubscriptions')} onPress={() => void Linking.openURL(APPLE_SUBSCRIPTIONS_URL)} />
        </View>

        <TextField
          testID="field-confirm"
          label={t('settings.delete.confirmLabel', { word: DELETE_CONFIRMATION_WORD })}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
        />

        {error ? <Notice tone="error" message={error} /> : null}

        <Button testID="delete-account-button" variant="destructive" title={t('settings.delete.action')} disabled={!confirmed} loading={remove.isPending} onPress={ask} />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
  block: { gap: spacing.sm },
});
