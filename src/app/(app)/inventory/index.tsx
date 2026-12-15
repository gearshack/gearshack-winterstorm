import { router, Stack } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';

import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Skeleton } from '@/components/ui/skeleton';
import { categoryName } from '@/features/categories';
import { useCategoryIndex } from '@/features/categories/queries';
import { GearRow } from '@/features/inventory/components/gear-row';
import { SummaryCard } from '@/features/inventory/components/summary-card';
import { GEAR_STATUSES, type GearItem } from '@/features/inventory/gear-item';
import {
  categoriesInUse,
  DEFAULT_GEAR_FILTER,
  filterGearItems,
  GEAR_SORTS,
  sortGearItems,
  summarizeGear,
  type GearFilter,
  type GearSort,
} from '@/features/inventory/gear-list';
import { useGearItems, useToggleFavourite } from '@/features/inventory/queries';
import { usePreferences } from '@/features/profile/queries';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function InventoryScreen() {
  const { t, i18n } = useTranslation();
  const palette = usePalette();
  const locale = i18n.language;
  const { data: items, isLoading, isError, refetch, isRefetching } = useGearItems();
  const { index } = useCategoryIndex();
  const { weightUnit } = usePreferences();
  const toggleFavourite = useToggleFavourite();

  const [filter, setFilter] = useState<GearFilter>(DEFAULT_GEAR_FILTER);
  const [sort, setSort] = useState<GearSort>('recent');

  const all = useMemo(() => items ?? [], [items]);
  const visible = useMemo(
    () => sortGearItems(filterGearItems(all, filter, index), sort, locale),
    [all, filter, index, sort, locale],
  );
  const totals = useMemo(() => summarizeGear(visible), [visible]);
  const usedCategories = useMemo(
    () => categoriesInUse(all.filter((item) => filter.status === 'all' || item.status === filter.status), index),
    [all, filter.status, index],
  );

  const open = useCallback((item: GearItem) => router.push(`/inventory/${item.id}`), []);
  const onToggleFavourite = useCallback(
    (item: GearItem) => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      toggleFavourite.mutate({ id: item.id, isFavourite: !item.isFavourite });
    },
    [toggleFavourite],
  );

  // Auch der Standardfilter "Im Besitz" kann alles ausblenden (z. B. nur Wunschliste): Immer einen Ausweg anbieten.
  const resetFilters = () => setFilter({ ...DEFAULT_GEAR_FILTER, status: 'all' });

  const header = (
    <View style={styles.header}>
      {all.length > 0 ? <SummaryCard totals={totals} weightUnit={weightUnit} locale={locale} /> : null}
      {all.length > 0 ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label={t('inventory.filter.all')} selected={filter.status === 'all'} onPress={() => setFilter({ ...filter, status: 'all' })} />
            {GEAR_STATUSES.map((status) => (
              <Chip
                key={status}
                label={t(`inventory.status.${status}`)}
                selected={filter.status === status}
                onPress={() => setFilter({ ...filter, status })}
              />
            ))}
            <Chip
              label={t('inventory.filter.favourites')}
              selected={filter.favouritesOnly}
              onPress={() => setFilter({ ...filter, favouritesOnly: !filter.favouritesOnly })}
            />
          </ScrollView>
          {usedCategories.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Chip
                label={t('inventory.filter.allCategories')}
                selected={filter.categoryId === null}
                onPress={() => setFilter({ ...filter, categoryId: null })}
              />
              {usedCategories.map(({ id }) => {
                const category = index.byId.get(id);
                return category ? (
                  <Chip
                    key={id}
                    label={categoryName(category, locale)}
                    selected={filter.categoryId === id}
                    onPress={() => setFilter({ ...filter, categoryId: filter.categoryId === id ? null : id })}
                  />
                ) : null;
              })}
            </ScrollView>
          ) : null}
        </>
      ) : null}
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: t('inventory.title') }} />
      <Stack.SearchBar
        placeholder={t('inventory.searchPlaceholder')}
        autoCapitalize="none"
        onChangeText={(event) => setFilter((current) => ({ ...current, query: event.nativeEvent.text }))}
      />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon="arrow.up.arrow.down" title={t('inventory.sort.label')}>
          {GEAR_SORTS.map((option) => (
            <Stack.Toolbar.MenuAction key={option} isOn={sort === option} onPress={() => setSort(option)}>
              {t(`inventory.sort.${option}`)}
            </Stack.Toolbar.MenuAction>
          ))}
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.Button icon="plus" accessibilityLabel={t('inventory.add')} onPress={() => router.push('/inventory/form')} />
      </Stack.Toolbar>

      {isLoading ? (
        <LoadingList />
      ) : isError && !items ? (
        <EmptyState
          icon="warning"
          title={t('inventory.error.title')}
          message={t('inventory.error.message')}
          actionLabel={t('common.retry')}
          onAction={() => void refetch()}
        />
      ) : (
        <FlatList
          testID="inventory-list"
          data={visible}
          keyExtractor={(item) => item.id}
          contentInsetAdjustmentBehavior="automatic"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={Separator}
          ListHeaderComponent={header}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={palette.primary} />}
          renderItem={({ item }) => (
            <GearRow
              item={item}
              weightUnit={weightUnit}
              locale={locale}
              categoryLabel={categoryLabelFor(item, index, locale)}
              onPress={open}
              onToggleFavourite={onToggleFavourite}
            />
          )}
          ListEmptyComponent={
            all.length === 0 ? (
              <EmptyState
                icon="gear"
                title={t('inventory.empty.title')}
                message={t('inventory.empty.message')}
                actionLabel={t('inventory.empty.action')}
                onAction={() => router.push('/inventory/form')}
              />
            ) : (
              <EmptyState
                icon="search"
                title={t('inventory.emptyFiltered.title')}
                message={t('inventory.emptyFiltered.message')}
                actionLabel={t('inventory.filter.reset')}
                onAction={resetFilters}
              />
            )
          }
        />
      )}
    </>
  );
}

function categoryLabelFor(item: GearItem, index: ReturnType<typeof useCategoryIndex>['index'], locale: string): string | undefined {
  const id = item.productTypeId ?? item.subcategoryId ?? item.categoryId;
  const category = id ? index.byId.get(id) : undefined;
  return category ? categoryName(category, locale) : undefined;
}

function Separator() {
  return <View style={styles.separator} />;
}

function LoadingList() {
  return (
    <LoadingGroup style={styles.content}>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} height={76} style={styles.skeletonRow} />
      ))}
    </LoadingGroup>
  );
}


const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl, flexGrow: 1 },
  header: { gap: spacing.md, paddingBottom: spacing.md, paddingTop: spacing.sm },
  chips: { gap: spacing.sm, paddingRight: spacing.md },
  separator: { height: spacing.sm },
  skeletonRow: { marginBottom: spacing.sm },
});
