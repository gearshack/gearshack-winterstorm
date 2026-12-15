import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { Avatar } from '@/features/community/components/avatar';
import { merchantLabel, type BlockedMerchant } from '@/features/offers/offers';
import { useBlockedMerchants, useUnblockMerchant } from '@/features/offers/queries';
import { formatDate } from '@/lib/format';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

/** Blockierte Händler: von ihnen kommen keine Angebote mehr; hier lässt sich die Sperre aufheben. */
export default function BlockedMerchantsScreen() {
  const { t, i18n } = useTranslation();
  const palette = usePalette();
  const blocked = useBlockedMerchants();
  const unblock = useUnblockMerchant();

  let empty;
  if (blocked.isLoading) {
    empty = (
      <LoadingGroup style={styles.skeletons}>
        <Skeleton height={64} />
        <Skeleton height={64} />
      </LoadingGroup>
    );
  } else if (blocked.isError) {
    empty = <EmptyState icon="warning" title={t('offers.error.title')} message={t('offers.error.message')} actionLabel={t('common.retry')} onAction={() => void blocked.refetch()} />;
  } else {
    empty = <EmptyState icon="lock" title={t('offers.blocked.empty.title')} message={t('offers.blocked.empty.message')} />;
  }

  const renderItem = ({ item }: { item: BlockedMerchant }) => {
    const name = merchantLabel(item.name, t('offers.unknownMerchant'));
    return (
      <View testID={`blocked-${item.merchantId}`} style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Avatar name={name} uri={item.logo} size={44} />
        <View style={styles.text}>
          <Text variant="subheading" numberOfLines={1}>
            {name}
          </Text>
          {item.blockedAt ? (
            <Text variant="caption" tone="muted">
              {t('offers.blocked.since', { date: formatDate(item.blockedAt, i18n.language) })}
            </Text>
          ) : null}
        </View>
        <Button testID={`unblock-${item.merchantId}`} title={t('offers.blocked.unblock')} variant="secondary" disabled={unblock.isPending} onPress={() => unblock.mutate(item.merchantId, { onError: () => Alert.alert(t('offers.blocked.failed')) })} style={styles.button} />
      </View>
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: t('offers.blocked.title') }} />
      <FlatList
        testID="blocked-merchants-list"
        data={blocked.data ?? []}
        keyExtractor={(item) => item.merchantId}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={empty}
        renderItem={renderItem}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, paddingLeft: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, minHeight: 64 },
  text: { flex: 1, gap: spacing.xxs },
  button: { minHeight: 44, paddingHorizontal: spacing.md },
});
