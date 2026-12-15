import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslation } from 'react-i18next';

import { useFeatureFlag } from '@/features/flags/queries';
import { AccountStatusScreen, isBlockedAccountStatus } from '@/features/profile/components/account-status-screen';
import { useProfile } from '@/features/profile/queries';
import { usePalette } from '@/theme/use-theme';

/**
 * Hauptnavigation der angemeldeten App: native Tab-Leiste (UITabBar auf iOS,
 * Material-Navigation auf Android). Die Tabs entsprechen den Kernbereichen aus
 * dem Phasenplan; Nachrichten, Social und VIP kommen in den späteren Phasen hinzu.
 */
export default function AppTabsLayout() {
  const { t } = useTranslation();
  const palette = usePalette();
  // Die Bereiche folgen den Schaltern des Webs (Admin-Bereich): Was dort aus ist, zeigt auch die App nicht.
  const { enabled: tripsEnabled } = useFeatureFlag('trip_reports');
  const { enabled: communityEnabled } = useFeatureFlag('community');
  const { data: profile } = useProfile();

  // Ein zur Löschung vorgemerktes oder gesperrtes Konto sieht nur die Statusseite (wiederherstellen oder abmelden).
  if (profile && isBlockedAccountStatus(profile.accountStatus)) {
    return <AccountStatusScreen status={profile.accountStatus} deletedAt={profile.deletedAt} />;
  }

  return (
    <NativeTabs tintColor={palette.primary} backgroundColor={palette.background} indicatorColor={palette.primaryTint}>
      <NativeTabs.Trigger name="index" hidden />

      <NativeTabs.Trigger name="inventory">
        <NativeTabs.Trigger.Label>{t('nav.inventory')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'shippingbox', selected: 'shippingbox.fill' }} md="inventory_2" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="loadouts">
        <NativeTabs.Trigger.Label>{t('nav.loadouts')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="list.bullet.clipboard" md="checklist" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="trips" hidden={!tripsEnabled}>
        <NativeTabs.Trigger.Label>{t('nav.trips')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="community" hidden={!communityEnabled}>
        <NativeTabs.Trigger.Label>{t('nav.community')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} md="group" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>{t('nav.settings')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
