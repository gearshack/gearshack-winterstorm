import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, StyleSheet, Switch, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { LoadingGroup } from '@/components/ui/loading-group';
import { SettingsGroup, SettingsRow } from '@/components/ui/settings-list';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { OfferRow } from '@/features/offers/components/offer-row';
import { isCurrent, type Offer } from '@/features/offers/offers';
import { useBlockedMerchants, useOffers } from '@/features/offers/queries';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

/**
 * Angebote: persönliche Preisangebote von Händlern zu Artikeln auf der Wunschliste. Gezeigt werden offene und angenommene;
 * abgelaufene, abgelehnte und Angebote blockierter Händler erscheinen nur bzw. gar nicht.
 */
export default function OffersScreen() {
  const { t } = useTranslation();
  const palette = usePalette();
  const offers = useOffers();
  const blocked = useBlockedMerchants();
  const [showAll, setShowAll] = useState(false);

  const blockedIds = useMemo(() => new Set((blocked.data ?? []).map((block) => block.merchantId)), [blocked.data]);
  const visible = useMemo(() => {
    const unblocked = (offers.data ?? []).filter((offer) => !blockedIds.has(offer.merchantId));
    return showAll ? unblocked : unblocked.filter((offer) => isCurrent(offer));
  }, [offers.data, blockedIds, showAll]);

  const open = (offer: Offer) => router.push(`/settings/offers/${offer.id}`);
  const refetch = () => {
    void offers.refetch();
    void blocked.refetch();
  };

  let empty;
  if (offers.isLoading) {
    empty = (
      <LoadingGroup style={styles.skeletons}>
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} height={88} />
        ))}
      </LoadingGroup>
    );
  } else if (offers.isError) {
    empty = <EmptyState icon="warning" title={t('offers.error.title')} message={t('offers.error.message')} actionLabel={t('common.retry')} onAction={refetch} />;
  } else {
    empty = <EmptyState icon="offer" title={t('offers.empty.title')} message={showAll ? t('offers.empty.messageAll') : t('offers.empty.message')} />;
  }

  return (
    <>
      <Stack.Screen options={{ title: t('offers.title') }} />
      <FlatList
        testID="offers-list"
        data={visible}
        keyExtractor={(offer) => offer.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={empty}
        refreshControl={<RefreshControl refreshing={offers.isRefetching} onRefresh={refetch} tintColor={palette.primary} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text variant="bodySm" tone="muted">
              {t('offers.intro')}
            </Text>
            <View style={[styles.toggle, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text variant="body" style={styles.toggleLabel}>
                {t('offers.showAll')}
              </Text>
              <Switch testID="offers-show-all" value={showAll} onValueChange={setShowAll} accessibilityLabel={t('offers.showAll')} trackColor={{ true: palette.primary }} />
            </View>
          </View>
        }
        ListFooterComponent={
          (blocked.data ?? []).length > 0 ? (
            <View style={styles.footer}>
              <SettingsGroup>
                <SettingsRow testID="offers-blocked" title={t('offers.blocked.row')} value={String((blocked.data ?? []).length)} onPress={() => router.push('/settings/offers/blocked')} />
              </SettingsGroup>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => <OfferRow offer={item} onPress={open} />}
      />
    </>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xxl, flexGrow: 1 },
  skeletons: { gap: spacing.sm },
  separator: { height: spacing.sm },
  header: { gap: spacing.md, marginBottom: spacing.md },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, minHeight: 48 },
  toggleLabel: { flex: 1 },
  footer: { marginTop: spacing.lg },
});
