import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { FormSection, Segmented } from '@/components/ui/form';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { currencyChoices } from '@/features/profile/preferences';
import { useProfile, useUpdateProfile } from '@/features/profile/queries';
import { formatPrice, formatWeight } from '@/lib/format';
import type { WeightDisplayUnit } from '@/lib/units';
import { spacing } from '@/theme/tokens';

const WEIGHT_UNITS: readonly WeightDisplayUnit[] = ['g', 'kg', 'oz', 'lb'];

/** Einheiten und Währung. Jede Auswahl wird sofort gespeichert und wirkt in der ganzen App (und im Web). */
export default function PreferencesScreen() {
  const { t, i18n } = useTranslation();
  const { data: profile, isLoading, refetch } = useProfile();
  const update = useUpdateProfile();

  if (isLoading) {
    return (
      <LoadingGroup style={styles.loading}>
        <Skeleton height={48} />
        <Skeleton height={96} />
      </LoadingGroup>
    );
  }
  if (!profile) {
    return <EmptyState icon="warning" title={t('settings.error.title')} message={t('settings.error.message')} actionLabel={t('common.retry')} onAction={() => void refetch()} />;
  }

  const currencies = currencyChoices(profile.currency);

  return (
    <ScrollView testID="preferences-screen" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      {update.isError ? <Notice tone="error" message={t('settings.saveFailed')} /> : null}

      <FormSection title={t('settings.preferences.weightUnit')}>
        <Segmented
          label={t('settings.preferences.weightUnit')}
          options={WEIGHT_UNITS.map((unit) => ({ value: unit, label: unit }))}
          value={profile.weightUnit}
          onChange={(unit) => update.mutate({ preferred_weight_unit: unit })}
        />
        <Text variant="caption" tone="muted">
          {t('settings.preferences.weightExample', { example: formatWeight(1250, profile.weightUnit, i18n.language) })}
        </Text>
      </FormSection>

      <FormSection title={t('settings.preferences.currency')}>
        <View style={styles.chips} testID="currency-chips">
          {currencies.map((code) => (
            <Chip key={code} label={code} selected={profile.currency === code} onPress={() => update.mutate({ preferred_currency: code })} />
          ))}
        </View>
        <Text variant="caption" tone="muted">
          {t('settings.preferences.currencyExample', { example: formatPrice(1234.5, profile.currency, i18n.language) })}
        </Text>
      </FormSection>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { padding: spacing.md, gap: spacing.md },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
