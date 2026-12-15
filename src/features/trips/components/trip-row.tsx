import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { formatWeight, parseDateOnly } from '@/lib/format';
import type { WeightDisplayUnit } from '@/lib/units';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import type { Trip } from '../trip';
import { computeTripDays } from '../trip-stats';

export interface TripRowProps {
  trip: Trip;
  /** Schon übersetzter Zeitraum. */
  dates: string;
  /** Schon übersetzter Name der Aktivität. */
  activity: string | null;
  running: boolean;
  weightUnit: WeightDisplayUnit;
  locale: string;
  onPress: (trip: Trip) => void;
}

function TripRowBase({ trip, dates, activity, running, weightUnit, locale, onPress }: TripRowProps) {
  const { t } = useTranslation();
  const palette = usePalette();

  const start = parseDateOnly(trip.startDate);
  const month = new Intl.DateTimeFormat(locale, { month: 'short' }).format(start);
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric' }).format(start);

  const days = computeTripDays(trip.startDate, trip.endDate);
  const weight = trip.totalWeightGrams === null ? null : formatWeight(trip.totalWeightGrams, weightUnit, locale);
  const stats = [t('trips.row.days', { days }), weight ? t('trips.row.weight', { weight }) : null].filter(Boolean).join(' · ');
  const summary = [trip.title, running ? t('trips.status.running') : null, dates, trip.location, activity, stats].filter(Boolean).join('. ');

  return (
    <Pressable
      testID={`trip-row-${trip.id}`}
      accessibilityRole="button"
      accessibilityLabel={summary}
      accessibilityHint={t('trips.row.openHint')}
      onPress={() => onPress(trip)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? palette.surfaceMuted : palette.surface, borderColor: palette.border },
      ]}>
      <View style={[styles.tile, { backgroundColor: running ? palette.primary : palette.primaryTint }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text variant="overline" style={{ color: running ? palette.onPrimary : palette.primary }} numberOfLines={1}>
          {month}
        </Text>
        <Text variant="heading" style={{ color: running ? palette.onPrimary : palette.primary }}>
          {day}
        </Text>
      </View>
      <View style={styles.text}>
        <Text variant="subheading" numberOfLines={1}>
          {trip.title}
        </Text>
        <Text variant="bodySm" tone="muted" numberOfLines={1}>
          {dates}
        </Text>
        {trip.location ? (
          <View style={styles.inline}>
            <Icon name="location" size={12} color={palette.textMuted} />
            <Text variant="caption" tone="muted" numberOfLines={1} style={styles.flex}>
              {trip.location}
            </Text>
          </View>
        ) : null}
        <View style={styles.badges}>
          {running ? <Badge label={t('trips.status.running')} tone="primary" /> : null}
          {activity ? <Badge label={activity} tone="accent" /> : null}
        </View>
        <Text variant="monoData" tone="muted" numberOfLines={1}>
          {stats}
        </Text>
      </View>
      <Icon name="chevron" size={14} color={palette.textMuted} />
    </Pressable>
  );
}

export const TripRow = memo(TripRowBase);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm + 2,
    paddingRight: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.lg,
  },
  tile: { width: 56, height: 64, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xxs },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  flex: { flex: 1 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
