import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { FlagGate } from '@/features/flags/flag-gate';
import { useVips } from '@/features/vip/queries';
import { VipRow } from '@/features/vip/components/vip-row';
import type { Vip } from '@/features/vip/vip';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function VipDirectoryScreen() {
  return (
    <FlagGate flag="vip_area" redirectTo="/community">
      <VipDirectoryContent />
    </FlagGate>
  );
}

/** VIP-Verzeichnis: Outdoor-Profis und ihre Packlisten, mit Suche nach Name und Beschreibung. */
function VipDirectoryContent() {
  const { t } = useTranslation();
  const palette = usePalette();
  const [typed, setTyped] = useState('');
  const term = useDebouncedValue(typed.trim(), 300);
  const query = useVips(term);
  const vips = query.data ?? [];

  const open = (vip: Vip) => router.push(`/community/vip/${vip.slug}`);

  let empty;
  if (query.isLoading) {
    empty = (
      <LoadingGroup style={styles.skeletons}>
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} height={80} />
        ))}
      </LoadingGroup>
    );
  } else if (query.isError) {
    empty = <EmptyState icon="warning" title={t('vip.error.title')} message={t('vip.error.message')} actionLabel={t('common.retry')} onAction={() => void query.refetch()} />;
  } else if (term) {
    empty = <EmptyState icon="search" title={t('vip.noResults.title')} message={t('vip.noResults.message')} />;
  } else {
    empty = <EmptyState icon="star" title={t('vip.empty.title')} message={t('vip.empty.message')} />;
  }

  return (
    <>
      <Stack.Screen options={{ title: t('vip.title') }} />
      <Stack.SearchBar placeholder={t('vip.searchPlaceholder')} autoCapitalize="none" onChangeText={(event) => setTyped(event.nativeEvent.text)} />
      <FlatList
        testID="vip-list"
        data={vips}
        keyExtractor={(vip) => vip.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={empty}
        ListHeaderComponent={
          vips.length > 0 ? (
            <Text variant="bodySm" tone="muted" style={styles.intro}>
              {t('vip.intro')}
            </Text>
          ) : undefined
        }
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={palette.primary} />}
        renderItem={({ item }) => <VipRow vip={item} onPress={open} />}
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
  intro: { marginBottom: spacing.md },
});
