import { router, Stack } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl, SectionList, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useActivityLabel } from '@/features/loadouts/labels';
import { usePreferences } from '@/features/profile/queries';
import { TripRow } from '@/features/trips/components/trip-row';
import { useTripDates } from '@/features/trips/labels';
import { useTrips } from '@/features/trips/queries';
import type { Trip } from '@/features/trips/trip';
import { filterTrips, groupTrips, isTripRunning } from '@/features/trips/trip-stats';
import { toDateOnly } from '@/lib/format';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function TripsScreen() {
  const { t, i18n } = useTranslation();
  const palette = usePalette();
  const locale = i18n.language;
  const { data: trips, isLoading, isError, refetch, isRefetching } = useTrips();
  const { weightUnit } = usePreferences();
  const activityLabel = useActivityLabel();
  const datesFor = useTripDates();
  const [query, setQuery] = useState('');

  const all = useMemo(() => trips ?? [], [trips]);
  const today = toDateOnly(new Date());
  const sections = useMemo(() => {
    const { upcoming, past } = groupTrips(filterTrips(all, query), today);
    return [
      { key: 'upcoming', title: t('trips.sections.upcoming'), data: upcoming },
      { key: 'past', title: t('trips.sections.past'), data: past },
    ].filter((section) => section.data.length > 0);
  }, [all, query, today, t]);

  const open = useCallback((trip: Trip) => router.push(`/trips/${trip.id}`), []);

  return (
    <>
      <Stack.Screen options={{ title: t('trips.title') }} />
      <Stack.SearchBar placeholder={t('trips.searchPlaceholder')} autoCapitalize="none" onChangeText={(event) => setQuery(event.nativeEvent.text)} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="plus" accessibilityLabel={t('trips.add')} onPress={() => router.push('/trips/form')} />
      </Stack.Toolbar>

      {isLoading ? (
        <LoadingGroup style={styles.content}>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} height={104} style={styles.skeletonRow} />
          ))}
        </LoadingGroup>
      ) : isError && !trips ? (
        <EmptyState
          icon="warning"
          title={t('trips.error.title')}
          message={t('trips.error.message')}
          actionLabel={t('common.retry')}
          onAction={() => void refetch()}
        />
      ) : (
        <SectionList
          testID="trip-list"
          sections={sections}
          keyExtractor={(trip) => trip.id}
          contentInsetAdjustmentBehavior="automatic"
          keyboardDismissMode="on-drag"
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={Separator}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={palette.primary} />}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader} accessibilityRole="header">
              <Text variant="overline" tone="muted">
                {section.title}
              </Text>
            </View>
          )}
          renderItem={({ item }) => (
            <TripRow
              trip={item}
              dates={datesFor(item)}
              activity={item.activityType ? activityLabel(item.activityType) : null}
              running={isTripRunning(item, today)}
              weightUnit={weightUnit}
              locale={locale}
              onPress={open}
            />
          )}
          ListEmptyComponent={
            all.length === 0 ? (
              <EmptyState
                icon="trip"
                title={t('trips.empty.title')}
                message={t('trips.empty.message')}
                actionLabel={t('trips.empty.action')}
                onAction={() => router.push('/trips/form')}
              />
            ) : (
              <EmptyState icon="search" title={t('trips.emptyFiltered.title')} message={t('trips.emptyFiltered.message')} />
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
  sectionHeader: { paddingTop: spacing.md, paddingBottom: spacing.sm },
  skeletonRow: { marginBottom: spacing.sm },
});
