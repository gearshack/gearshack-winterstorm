import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { categoryName } from '@/features/categories';
import { useCategoryIndex } from '@/features/categories/queries';
import { useGearItems } from '@/features/inventory/queries';
import { GearPicker } from '@/features/loadouts/components/gear-picker';
import { ItemRow } from '@/features/loadouts/components/item-row';
import { ItemSheet } from '@/features/loadouts/components/item-sheet';
import { WeightSummary } from '@/features/loadouts/components/weight-summary';
import { useLoadoutTags } from '@/features/loadouts/labels';
import type { LoadoutItemChanges } from '@/features/loadouts/loadout';
import { groupByCategory, resolveEntries, summarizeWeights, type WeightEntry } from '@/features/loadouts/loadout-weight';
import {
  useAddLoadoutItems,
  useDeleteLoadout,
  useDuplicateLoadout,
  useGearById,
  useLoadout,
  useRemoveLoadoutItem,
  useUpdateLoadoutItem,
} from '@/features/loadouts/queries';
import { useFeatureFlag } from '@/features/flags/queries';
import { usePreferences } from '@/features/profile/queries';
import { formatDate, formatWeight } from '@/lib/format';
import { cfImageUrl } from '@/lib/images';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function LoadoutDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const palette = usePalette();
  const locale = i18n.language;
  const { data: loadout, isLoading } = useLoadout(id);
  const { data: gearItems } = useGearItems();
  const { gearById, isLoading: gearLoading } = useGearById();
  const { index } = useCategoryIndex();
  const { weightUnit } = usePreferences();
  const tagsFor = useLoadoutTags();
  const { enabled: tripsEnabled } = useFeatureFlag('trip_reports');

  const addItems = useAddLoadoutItems();
  const updateItem = useUpdateLoadoutItem();
  const removeItem = useRemoveLoadoutItem();
  const remove = useDeleteLoadout();
  const duplicate = useDuplicateLoadout();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const entries = useMemo(() => (loadout ? resolveEntries(loadout.items, gearById) : []), [loadout, gearById]);
  const weights = useMemo(() => summarizeWeights(entries), [entries]);
  const groups = useMemo(() => groupByCategory(entries, index, locale), [entries, index, locale]);
  const includedGear = useMemo(
    () => new Set((loadout?.items ?? []).flatMap((item) => (item.gearItemId ? [item.gearItemId] : []))),
    [loadout],
  );
  // Das Sheet liest den Eintrag aus der aktuellen Liste: Änderungen erscheinen sofort, ein entfernter Eintrag schließt es.
  const editing = editingId ? (entries.find((entry) => entry.entry.id === editingId) ?? null) : null;

  if (isLoading || gearLoading) {
    return (
      <View style={styles.loading}>
        <Skeleton height={32} width="60%" />
        <Skeleton height={170} />
        <Skeleton height={64} />
        <Skeleton height={64} />
      </View>
    );
  }

  if (!loadout) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState icon="warning" title={t('loadouts.detail.notFound')} actionLabel={t('common.back')} onAction={() => router.back()} />
      </>
    );
  }

  const current = loadout;
  const tags = tagsFor(current);
  const hero = cfImageUrl(current.heroImageCfId, 'fullsize');

  function confirmDelete() {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(t('loadouts.detail.deleteTitle', { name: current.name }), t('loadouts.detail.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () =>
          remove.mutate(current.id, {
            onSuccess: () => router.back(),
            onError: () => Alert.alert(t('loadouts.detail.deleteFailed')),
          }),
      },
    ]);
  }

  function copy() {
    duplicate.mutate(
      { source: current, name: t('loadouts.detail.copyName', { name: current.name }) },
      {
        onSuccess: (created) => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          router.push(`/loadouts/${created.id}`);
        },
        onError: () => Alert.alert(t('loadouts.detail.duplicateFailed')),
      },
    );
  }

  function add(gearItemIds: string[]) {
    addItems.mutate(
      { loadout: current, gearItemIds },
      {
        onSuccess: () => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setPickerOpen(false);
        },
        onError: () => Alert.alert(t('loadouts.picker.failed')),
      },
    );
  }

  function change(item: WeightEntry, changes: LoadoutItemChanges) {
    updateItem.mutate({ item: item.entry, changes }, { onError: () => Alert.alert(t('loadouts.item.sheet.updateFailed')) });
  }

  function dropItem(item: WeightEntry) {
    removeItem.mutate(item.entry, {
      onSuccess: () => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setEditingId(null);
      },
      onError: () => Alert.alert(t('loadouts.item.sheet.removeFailed')),
    });
  }

  function showGear(gearItemId: string) {
    setEditingId(null);
    router.push(`/inventory/${gearItemId}`);
  }

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="plus" accessibilityLabel={t('loadouts.detail.addGear')} onPress={() => setPickerOpen(true)} />
        <Stack.Toolbar.Menu icon="ellipsis.circle">
          <Stack.Toolbar.MenuAction icon="pencil" onPress={() => router.push({ pathname: '/loadouts/form', params: { id: current.id } })}>
            {t('loadouts.detail.edit')}
          </Stack.Toolbar.MenuAction>
          {tripsEnabled ? (
            <Stack.Toolbar.MenuAction icon="map" onPress={() => router.push({ pathname: '/trips/form', params: { loadoutId: current.id } })}>
              {t('loadouts.detail.planTrip')}
            </Stack.Toolbar.MenuAction>
          ) : null}
          <Stack.Toolbar.MenuAction icon="plus.square.on.square" onPress={copy}>
            {t('loadouts.detail.duplicate')}
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="trash" destructive onPress={confirmDelete}>
            {t('loadouts.detail.delete')}
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>

      <ScrollView testID="loadout-detail" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        {hero ? (
          <View style={[styles.hero, { backgroundColor: palette.surfaceMuted }]}>
            <Image source={{ uri: hero }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} accessibilityLabel={current.name} />
          </View>
        ) : null}

        <View style={styles.titleBlock}>
          <Text variant="displayMd" selectable>
            {current.name}
          </Text>
          {current.description ? (
            <Text variant="body" tone="muted" selectable>
              {current.description}
            </Text>
          ) : null}
          {tags.length > 0 || current.tripDate ? (
            <View style={styles.badges}>
              {tags.map((tag) => (
                <Badge key={tag} label={tag} tone="primary" />
              ))}
              {current.tripDate ? (
                <View style={styles.date} accessible accessibilityLabel={t('loadouts.detail.tripOn', { date: formatDate(current.tripDate, locale) })}>
                  <Icon name="calendar" size={13} color={palette.textMuted} />
                  <Text variant="caption" tone="muted">
                    {formatDate(current.tripDate, locale)}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        <WeightSummary weights={weights} weightUnit={weightUnit} locale={locale} />

        {entries.length === 0 ? (
          <EmptyState
            icon="gear"
            title={t('loadouts.detail.empty.title')}
            message={(gearItems?.length ?? 0) === 0 ? t('loadouts.detail.empty.noInventory') : t('loadouts.detail.empty.message')}
            actionLabel={t('loadouts.detail.addGear')}
            onAction={() => setPickerOpen(true)}
          />
        ) : (
          <>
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
                  {group.entries.map((item) => (
                    <ItemRow key={item.entry.id} item={item} weightUnit={weightUnit} locale={locale} onPress={(pressed) => setEditingId(pressed.entry.id)} />
                  ))}
                </View>
              );
            })}
            <Button variant="secondary" title={t('loadouts.detail.addGear')} icon={<Icon name="add" size={16} color={palette.text} />} onPress={() => setPickerOpen(true)} />
          </>
        )}
      </ScrollView>

      <GearPicker
        visible={pickerOpen}
        items={gearItems ?? []}
        excludedIds={includedGear}
        index={index}
        weightUnit={weightUnit}
        locale={locale}
        busy={addItems.isPending}
        onConfirm={add}
        onClose={() => setPickerOpen(false)}
      />
      <ItemSheet
        item={editing}
        weightUnit={weightUnit}
        locale={locale}
        onChange={change}
        onRemove={dropItem}
        onShowGear={showGear}
        onClose={() => setEditingId(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  loading: { padding: spacing.md, gap: spacing.md },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl },
  hero: { height: 170, borderRadius: radius.xl, overflow: 'hidden' },
  titleBlock: { gap: spacing.xs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  date: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  group: { gap: spacing.sm },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
});
