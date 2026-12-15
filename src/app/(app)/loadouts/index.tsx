import { router, Stack } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Skeleton } from '@/components/ui/skeleton';
import { LoadoutRow } from '@/features/loadouts/components/loadout-row';
import { useLoadoutTags } from '@/features/loadouts/labels';
import { filterLoadouts, LOADOUT_SORTS, sortLoadouts, type LoadoutSort } from '@/features/loadouts/loadout-list';
import type { Loadout } from '@/features/loadouts/loadout';
import { useLoadouts, useLoadoutWeights } from '@/features/loadouts/queries';
import { usePreferences } from '@/features/profile/queries';
import { toDateOnly } from '@/lib/format';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function LoadoutsScreen() {
  const { t, i18n } = useTranslation();
  const palette = usePalette();
  const locale = i18n.language;
  const { data: loadouts, isLoading, isError, refetch, isRefetching } = useLoadouts();
  const { weights } = useLoadoutWeights(loadouts);
  const { weightUnit } = usePreferences();
  const tagsFor = useLoadoutTags();

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<LoadoutSort>('recent');

  const all = useMemo(() => loadouts ?? [], [loadouts]);
  const visible = useMemo(
    () => sortLoadouts(filterLoadouts(all, query), sort, weights, locale, toDateOnly(new Date())),
    [all, query, sort, weights, locale],
  );

  const open = useCallback((loadout: Loadout) => router.push(`/loadouts/${loadout.id}`), []);

  return (
    <>
      <Stack.Screen options={{ title: t('loadouts.title') }} />
      <Stack.SearchBar
        placeholder={t('loadouts.searchPlaceholder')}
        autoCapitalize="none"
        onChangeText={(event) => setQuery(event.nativeEvent.text)}
      />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon="arrow.up.arrow.down" title={t('loadouts.sort.label')}>
          {LOADOUT_SORTS.map((option) => (
            <Stack.Toolbar.MenuAction key={option} isOn={sort === option} onPress={() => setSort(option)}>
              {t(`loadouts.sort.${option}`)}
            </Stack.Toolbar.MenuAction>
          ))}
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.Button icon="plus" accessibilityLabel={t('loadouts.add')} onPress={() => router.push('/loadouts/form')} />
      </Stack.Toolbar>

      {isLoading ? (
        <LoadingGroup style={styles.content}>
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} height={96} style={styles.skeletonRow} />
          ))}
        </LoadingGroup>
      ) : isError && !loadouts ? (
        <EmptyState
          icon="warning"
          title={t('loadouts.error.title')}
          message={t('loadouts.error.message')}
          actionLabel={t('common.retry')}
          onAction={() => void refetch()}
        />
      ) : (
        <FlatList
          testID="loadout-list"
          data={visible}
          keyExtractor={(loadout) => loadout.id}
          contentInsetAdjustmentBehavior="automatic"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={Separator}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={palette.primary} />}
          renderItem={({ item }) => (
            <LoadoutRow loadout={item} weights={weights.get(item.id)} weightUnit={weightUnit} locale={locale} tags={tagsFor(item)} onPress={open} />
          )}
          ListEmptyComponent={
            all.length === 0 ? (
              <EmptyState
                icon="loadout"
                title={t('loadouts.empty.title')}
                message={t('loadouts.empty.message')}
                actionLabel={t('loadouts.empty.action')}
                onAction={() => router.push('/loadouts/form')}
              />
            ) : (
              <EmptyState icon="search" title={t('loadouts.emptyFiltered.title')} message={t('loadouts.emptyFiltered.message')} />
            )
          }
        />
      )}
    </>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.xxl, flexGrow: 1 },
  separator: { height: spacing.sm },
  skeletonRow: { marginBottom: spacing.sm },
});
