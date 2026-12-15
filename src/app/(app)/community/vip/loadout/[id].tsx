import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Notice } from '@/components/ui/notice';
import { SettingsGroup, SettingsRow } from '@/components/ui/settings-list';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { categoryName } from '@/features/categories';
import { useCategoryIndex } from '@/features/categories/queries';
import { FlagGate } from '@/features/flags/flag-gate';
import { ItemRow } from '@/features/loadouts/components/item-row';
import { WeightSummary } from '@/features/loadouts/components/weight-summary';
import { useLoadoutTags } from '@/features/loadouts/labels';
import { groupByCategory, resolveEntries, summarizeWeights } from '@/features/loadouts/loadout-weight';
import { useDuplicateLoadout } from '@/features/loadouts/queries';
import { usePreferences } from '@/features/profile/queries';
import { useVipLoadout } from '@/features/vip/queries';
import { formatWeight } from '@/lib/format';
import { spacing } from '@/theme/tokens';

export default function VipLoadoutScreen() {
  return (
    <FlagGate flag="vip_area" redirectTo="/community">
      <VipLoadoutContent />
    </FlagGate>
  );
}

/** Eine VIP-Packliste zum Ansehen: Gewichte, Einträge nach Kategorie, Quelle; als eigene Packliste kopieren. */
function VipLoadoutContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const query = useVipLoadout(id);
  const { index } = useCategoryIndex();
  const { weightUnit } = usePreferences();
  const tagsFor = useLoadoutTags();
  const duplicate = useDuplicateLoadout();
  const detail = query.data ?? null;

  // Einträge mit Verknüpfung zeigen auf Teile im Inventar des VIP, die für andere nicht lesbar sind; gezeigt und kopiert werden nur Referenzeinträge.
  const items = useMemo(() => (detail ? detail.loadout.items.filter((item) => item.kind === 'reference') : []), [detail]);
  const entries = useMemo(() => resolveEntries(items, new Map()), [items]);
  const weights = useMemo(() => summarizeWeights(entries), [entries]);
  const groups = useMemo(() => groupByCategory(entries, index, locale), [entries, index, locale]);

  if (query.isLoading) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <LoadingGroup style={styles.loading}>
          <Skeleton height={32} width="60%" />
          <Skeleton height={170} />
          <Skeleton height={64} />
        </LoadingGroup>
      </>
    );
  }
  if (query.isError || !detail) {
    const failed = query.isError;
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState
          icon="warning"
          title={failed ? t('vip.error.title') : t('vip.loadout.notFound')}
          message={failed ? t('vip.error.message') : undefined}
          actionLabel={failed ? t('common.retry') : t('common.back')}
          onAction={failed ? () => void query.refetch() : () => router.back()}
        />
      </>
    );
  }

  const { loadout, sourceUrl } = detail;
  const tags = tagsFor(loadout);

  function copy() {
    duplicate.mutate(
      { source: { ...loadout, items }, name: t('vip.loadout.copyName', { name: loadout.name }) },
      {
        onSuccess: (created) => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          router.push(`/loadouts/${created.id}`);
        },
        onError: () => Alert.alert(t('vip.loadout.copyFailed')),
      },
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <ScrollView testID="vip-loadout" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <View style={styles.titleBlock}>
          <Text variant="displayMd" selectable>
            {loadout.name}
          </Text>
          {loadout.description ? (
            <Text variant="body" tone="muted" selectable>
              {loadout.description}
            </Text>
          ) : null}
          {tags.length > 0 ? (
            <View style={styles.badges}>
              {tags.map((tag) => (
                <Badge key={tag} label={tag} tone="primary" />
              ))}
            </View>
          ) : null}
        </View>

        {sourceUrl ? (
          <SettingsGroup>
            <SettingsRow testID="vip-loadout-source" title={t('vip.loadout.source')} value={t('vip.loadout.viewOriginal')} onPress={() => void WebBrowser.openBrowserAsync(sourceUrl)} accessibilityHint={t('vip.openLinkHint')} />
          </SettingsGroup>
        ) : null}

        {entries.length === 0 ? (
          <Notice tone="info" message={t('vip.loadout.noItems')} />
        ) : (
          <>
            <WeightSummary weights={weights} weightUnit={weightUnit} locale={locale} />
            {groups.map((group) => {
              const category = group.categoryId ? index.byId.get(group.categoryId) : undefined;
              const title = category ? categoryName(category, locale) : t('loadouts.detail.uncategorized');
              return (
                <View key={group.categoryId ?? 'none'} style={styles.group}>
                  <View style={styles.groupHeader} accessibilityRole="header">
                    <Text variant="overline" tone="muted" style={styles.flex}>
                      {title}
                    </Text>
                    <Text variant="monoData" tone="muted">
                      {formatWeight(group.weightGrams, weightUnit, locale)}
                    </Text>
                  </View>
                  {group.entries.map((entry) => (
                    <ItemRow key={entry.entry.id} item={entry} weightUnit={weightUnit} locale={locale} />
                  ))}
                </View>
              );
            })}
            <Button testID="vip-loadout-copy" title={t('vip.loadout.copy')} loading={duplicate.isPending} icon={<Icon name="loadout" size={16} color="#ffffff" />} onPress={copy} />
          </>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  loading: { padding: spacing.md, gap: spacing.md },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl },
  titleBlock: { gap: spacing.xs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  group: { gap: spacing.sm },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
});
