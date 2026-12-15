import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { FormSection, Segmented, SwitchRow } from '@/components/ui/form';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { MESSAGING_PRIVACY } from '@/features/social/privacy';
import { usePrivacySettings, useUpdatePrivacy } from '@/features/social/privacy-queries';
import { spacing } from '@/theme/tokens';

/** Privatsphäre: wer schreiben darf und ob man in der Mitgliedersuche erscheint. Jede Änderung wird sofort gespeichert und gilt auch im Web. */
export default function PrivacyScreen() {
  const { t } = useTranslation();
  const { data: settings, isLoading, refetch } = usePrivacySettings();
  const update = useUpdatePrivacy();

  if (isLoading) {
    return (
      <LoadingGroup style={styles.loading}>
        <Skeleton height={48} />
        <Skeleton height={96} />
      </LoadingGroup>
    );
  }
  if (!settings) {
    return <EmptyState icon="warning" title={t('settings.error.title')} message={t('settings.error.message')} actionLabel={t('common.retry')} onAction={() => void refetch()} />;
  }

  return (
    <ScrollView testID="privacy-screen" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      {update.isError ? <Notice tone="error" message={t('settings.saveFailed')} /> : null}

      <FormSection title={t('settings.privacy.messaging.title')}>
        <Segmented
          label={t('settings.privacy.messaging.title')}
          options={MESSAGING_PRIVACY.map((value) => ({ value, label: t(`settings.privacy.messaging.${value}`) }))}
          value={settings.messagingPrivacy}
          onChange={(value) => update.mutate({ messaging_privacy: value })}
        />
        <Text variant="caption" tone="muted">
          {t('settings.privacy.messaging.footer')}
        </Text>
      </FormSection>

      <FormSection title={t('settings.privacy.discoverable.label')}>
        <SwitchRow testID="privacy-discoverable" label={t('settings.privacy.discoverable.label')} value={settings.discoverable} onValueChange={(value) => update.mutate({ discoverable: value })} />
        <Text variant="caption" tone="muted">
          {t('settings.privacy.discoverable.footer')}
        </Text>
      </FormSection>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { padding: spacing.md, gap: spacing.md },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
});
