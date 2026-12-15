import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { router, Stack } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Notice } from '@/components/ui/notice';
import { SettingsGroup, SettingsRow } from '@/components/ui/settings-list';
import { Text } from '@/components/ui/text';
import { signOut } from '@/features/auth/actions';
import { useSession } from '@/features/auth/session-provider';
import { Avatar } from '@/features/community/components/avatar';
import { useOfferSummary } from '@/features/offers/queries';
import { planOf } from '@/features/profile/plan';
import { useProfile } from '@/features/profile/queries';
import { useUnreadNotificationCount } from '@/features/social/notification-queries';
import { env } from '@/lib/env';
import { cfImageUrl } from '@/lib/images';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

/** Adresse für Fragen und Rückmeldungen (steht auch im Web). */
export const SUPPORT_EMAIL = 'info@gearshack.app';

/** Rechtstexte liegen im Web (Datenschutz, AGB, Impressum); sie öffnen im Browserfenster der App. */
const LEGAL_PAGES = [
  { key: 'privacy', path: '/legal/privacy' },
  { key: 'terms', path: '/legal/agb' },
  { key: 'imprint', path: '/legal/impressum' },
] as const;

export default function SettingsScreen() {
  const { t } = useTranslation();
  const palette = usePalette();
  const { session } = useSession();
  const { data: profile } = useProfile();
  const unreadNotifications = useUnreadNotificationCount();
  const offerSummary = useOfferSummary();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const email = session?.user.email ?? null;
  const name = profile?.displayName ?? email ?? '–';
  const avatar = cfImageUrl(profile?.avatarCfId, 'thumbnail') ?? profile?.avatarUrl ?? null;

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
    <>
      <Stack.Screen options={{ title: t('nav.settings') }} />
      <ScrollView testID="settings-screen" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Pressable
          testID="settings-profile"
          accessibilityRole="button"
          accessibilityLabel={`${t('settings.profile.open')}: ${name}`}
          onPress={() => router.push('/settings/profile')}
          style={({ pressed }) => [styles.profile, { backgroundColor: pressed ? palette.surfaceMuted : palette.surface, borderColor: palette.border }]}>
          <Avatar name={profile?.displayName ?? null} uri={avatar} size={56} />
          <View style={styles.profileText}>
            <Text variant="heading" numberOfLines={1}>
              {name}
            </Text>
            {email ? (
              <Text variant="bodySm" tone="muted" numberOfLines={1}>
                {email}
              </Text>
            ) : null}
          </View>
          <Icon name="chevron" size={14} color={palette.textMuted} />
        </Pressable>

        <SettingsGroup>
          <SettingsRow testID="settings-notifications" title={t('notifications.title')} value={unreadNotifications > 0 ? String(unreadNotifications) : undefined} onPress={() => router.push('/settings/notifications')} />
          {offerSummary.total > 0 ? <SettingsRow testID="settings-offers" title={t('offers.title')} value={offerSummary.fresh > 0 ? String(offerSummary.fresh) : undefined} onPress={() => router.push('/settings/offers')} /> : null}
        </SettingsGroup>

        <SettingsGroup title={t('settings.preferences.title')}>
          <SettingsRow
            testID="settings-preferences"
            title={t('settings.preferences.units')}
            value={profile ? `${profile.weightUnit} · ${profile.currency}` : undefined}
            onPress={() => router.push('/settings/preferences')}
          />
          <SettingsRow title={t('settings.language')} value={t('settings.languageValue')} onPress={() => void Linking.openSettings()} accessibilityHint={t('settings.languageHint')} />
        </SettingsGroup>

        <SettingsGroup title={t('settings.safety.title')} footer={t('settings.safety.footer')}>
          <SettingsRow testID="settings-privacy" title={t('settings.privacy.row')} onPress={() => router.push('/settings/privacy')} />
          <SettingsRow testID="settings-blocked" title={t('settings.safety.blocked')} onPress={() => router.push('/settings/blocked')} />
        </SettingsGroup>

        <SettingsGroup title={t('settings.about')}>
          {LEGAL_PAGES.map((page) => (
            <SettingsRow key={page.key} testID={`settings-legal-${page.key}`} title={t(`settings.legal.${page.key}`)} onPress={() => void WebBrowser.openBrowserAsync(`${env.apiUrl}${page.path}`)} />
          ))}
          <SettingsRow testID="settings-support" title={t('settings.support')} value={SUPPORT_EMAIL} onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} />
          <SettingsRow title={t('settings.version')} value={Constants.expoConfig?.version ?? '–'} />
        </SettingsGroup>

        <SettingsGroup title={t('settings.account')}>
          {profile ? <SettingsRow testID="settings-plan" title={t('settings.plan.title')} value={t(`settings.plan.${planOf(profile)}`)} /> : null}
          <SettingsRow testID="settings-sign-out" title={signingOut ? t('settings.signingOut') : t('nav.signOut')} onPress={signingOut ? undefined : () => void handleSignOut()} chevron={false} />
          <SettingsRow testID="settings-delete-account" title={t('settings.delete.action')} destructive onPress={() => router.push('/settings/delete-account')} />
        </SettingsGroup>

        {error ? <Notice tone="error" message={error} /> : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg },
  profileText: { flex: 1, gap: spacing.xxs },
});
