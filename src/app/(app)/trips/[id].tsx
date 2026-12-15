import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useActivityLabel } from '@/features/loadouts/labels';
import { useLoadouts } from '@/features/loadouts/queries';
import { usePreferences } from '@/features/profile/queries';
import { TripGearRow } from '@/features/trips/components/trip-gear-row';
import { TripSummary } from '@/features/trips/components/trip-summary';
import { useTripDates } from '@/features/trips/labels';
import { useDeleteTrip, useToggleTripGearUsed, useTrip, useTripGear } from '@/features/trips/queries';
import type { Trip, TripGearItem } from '@/features/trips/trip';
import { computeTripDays, isTripRunning, summarizeTripGear, visibleTripGear, type TripGearFilter } from '@/features/trips/trip-stats';
import { toDateOnly } from '@/lib/format';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

const FILTERS: readonly TripGearFilter[] = ['all', 'used', 'unused'];

export default function TripDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const palette = usePalette();
  const locale = i18n.language;
  const { data: trip, isLoading } = useTrip(id);
  const gearQuery = useTripGear(id);
  const { data: loadouts } = useLoadouts();
  const { weightUnit } = usePreferences();
  const activityLabel = useActivityLabel();
  const datesFor = useTripDates();
  const remove = useDeleteTrip();
  const toggle = useToggleTripGearUsed();
  const [filter, setFilter] = useState<TripGearFilter>('all');

  const gear = gearQuery.data;
  const totals = useMemo(() => summarizeTripGear(gear ?? []), [gear]);
  const visible = useMemo(() => visibleTripGear(gear ?? [], filter, locale), [gear, filter, locale]);

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <Skeleton height={32} width="60%" />
        <Skeleton height={140} />
        <Skeleton height={64} />
        <Skeleton height={64} />
      </View>
    );
  }

  if (!trip) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState icon="warning" title={t('trips.detail.notFound')} actionLabel={t('common.back')} onAction={() => router.back()} />
      </>
    );
  }

  const current = trip;
  const loadout = current.loadoutId ? (loadouts?.find((candidate) => candidate.id === current.loadoutId) ?? null) : null;
  const running = isTripRunning(current, toDateOnly(new Date()));
  const days = computeTripDays(current.startDate, current.endDate);

  function confirmDelete(target: Trip) {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(t('trips.detail.deleteTitle', { title: target.title }), t('trips.detail.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () =>
          remove.mutate(target, {
            onSuccess: () => router.back(),
            onError: () => Alert.alert(t('trips.detail.deleteFailed')),
          }),
      },
    ]);
  }

  function toggleUsed(item: TripGearItem) {
    toggle.mutate({ trip: current, item, wasUsed: !item.wasUsed }, { onError: () => Alert.alert(t('trips.gear.toggleFailed')) });
  }

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon="ellipsis.circle">
          <Stack.Toolbar.MenuAction icon="pencil" onPress={() => router.push({ pathname: '/trips/form', params: { id: current.id } })}>
            {t('trips.detail.edit')}
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="trash" destructive onPress={() => confirmDelete(current)}>
            {t('trips.detail.delete')}
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>

      <ScrollView testID="trip-detail" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <View style={styles.titleBlock}>
          <Text variant="displayMd" selectable>
            {current.title}
          </Text>
          <View style={styles.badges}>
            {running ? <Badge label={t('trips.status.running')} tone="primary" /> : null}
            {current.activityType ? <Badge label={activityLabel(current.activityType)} tone="accent" /> : null}
          </View>
          <View style={styles.inline} accessible accessibilityLabel={`${datesFor(current)}, ${t('trips.detail.days', { days })}`}>
            <Icon name="calendar" size={14} color={palette.textMuted} />
            <Text variant="body" tone="muted">
              {datesFor(current)} · {t('trips.detail.days', { days })}
            </Text>
          </View>
          {current.location ? (
            <View style={styles.inline} accessible accessibilityLabel={t('trips.detail.location', { location: current.location })}>
              <Icon name="location" size={14} color={palette.textMuted} />
              <Text variant="body" tone="muted" style={styles.flex} selectable>
                {current.location}
              </Text>
            </View>
          ) : null}
          {current.description ? (
            <Text variant="body" tone="muted" selectable>
              {current.description}
            </Text>
          ) : null}
        </View>

        {loadout ? (
          <Pressable
            testID="trip-loadout-link"
            accessibilityRole="link"
            accessibilityLabel={`${t('trips.detail.openLoadout')}: ${loadout.name}`}
            onPress={() => router.push(`/loadouts/${loadout.id}`)}
            style={({ pressed }) => [styles.link, { backgroundColor: pressed ? palette.surfaceMuted : palette.surface, borderColor: palette.border }]}>
            <Icon name="loadout" size={18} color={palette.primary} />
            <View style={styles.flex}>
              <Text variant="caption" tone="muted">
                {t('trips.detail.loadout')}
              </Text>
              <Text variant="subheading" numberOfLines={1}>
                {loadout.name}
              </Text>
            </View>
            <Icon name="chevron" size={14} color={palette.textMuted} />
          </Pressable>
        ) : null}

        {gearQuery.isLoading ? (
          <View style={styles.loading}>
            <Skeleton height={140} />
            <Skeleton height={56} />
            <Skeleton height={56} />
          </View>
        ) : gearQuery.isError && !gear ? (
          <>
            <Notice tone="error" message={t('trips.error.message')} />
            <Chip label={t('common.retry')} onPress={() => void gearQuery.refetch()} />
          </>
        ) : (gear ?? []).length === 0 ? (
          <EmptyState icon="gear" title={t('trips.gear.empty.title')} message={t('trips.gear.empty.message')} />
        ) : (
          <>
            <TripSummary totals={totals} weightUnit={weightUnit} locale={locale} />

            <View style={styles.section}>
              <Text variant="overline" tone="muted" accessibilityRole="header">
                {t('trips.gear.title')}
              </Text>
              <Text variant="bodySm" tone="muted">
                {t('trips.gear.help')}
              </Text>
              <View style={styles.chips} accessibilityRole="radiogroup">
                {FILTERS.map((option) => (
                  <Chip key={option} testID={`trip-filter-${option}`} label={t(`trips.filter.${option}`)} selected={filter === option} onPress={() => setFilter(option)} />
                ))}
              </View>
              {visible.length === 0 ? (
                <Text variant="body" tone="muted" style={styles.centered}>
                  {filter === 'used' ? t('trips.gear.emptyUsed') : t('trips.gear.emptyUnused')}
                </Text>
              ) : (
                visible.map((item) => <TripGearRow key={item.id} item={item} weightUnit={weightUnit} locale={locale} onToggle={toggleUsed} />)
              )}
            </View>
          </>
        )}

        {!current.loadoutId && (gear ?? []).length > 0 ? (
          <Text variant="caption" tone="muted">
            {t('trips.detail.loadoutGone')}
          </Text>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  loading: { padding: spacing.md, gap: spacing.md },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl },
  titleBlock: { gap: spacing.sm },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xs },
  centered: { textAlign: 'center', paddingVertical: spacing.lg },
});
