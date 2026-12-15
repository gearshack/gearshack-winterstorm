import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { formatWeight } from '@/lib/format';
import type { WeightDisplayUnit } from '@/lib/units';
import { fontFamily, radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import type { TripGearTotals } from '../trip-stats';

export interface TripSummaryProps {
  totals: TripGearTotals;
  weightUnit: WeightDisplayUnit;
  locale: string;
}

/**
 * Auswertung der Tour: wie viele Teile genutzt wurden und wie viel Gewicht unnötig mitgetragen wurde.
 * Der Balken zeigt das Verhältnis von genutztem und nicht genutztem Gewicht.
 */
export function TripSummary({ totals, weightUnit, locale }: TripSummaryProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const format = (grams: number) => formatWeight(grams, weightUnit, locale);

  const headline = t('trips.summary.usedOf', { used: totals.usedCount, items: totals.entries });
  const legend = [
    { key: 'total', label: t('trips.summary.total'), grams: totals.totalGrams, color: palette.textMuted },
    { key: 'used', label: t('trips.summary.used'), grams: totals.usedGrams, color: palette.primary },
    { key: 'unused', label: t('trips.summary.unused'), grams: totals.unusedGrams, color: palette.accent },
  ];

  return (
    <View
      testID="trip-summary"
      accessible
      accessibilityLabel={`${headline}. ${legend.map((entry) => `${entry.label}: ${format(entry.grams)}`).join(', ')}`}
      style={[styles.card, { backgroundColor: palette.primaryTint }]}>
      <Text variant="displayMd" style={{ color: palette.primary, fontFamily: fontFamily.display }} numberOfLines={1} adjustsFontSizeToFit>
        {headline}
      </Text>

      <View style={[styles.bar, { backgroundColor: palette.border }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {totals.usedGrams > 0 ? <View style={{ flex: totals.usedGrams, backgroundColor: palette.primary }} /> : null}
        {totals.unusedGrams > 0 ? <View style={{ flex: totals.unusedGrams, backgroundColor: palette.accent }} /> : null}
      </View>

      <View style={styles.legend}>
        {legend.map((entry) => (
          <View key={entry.key} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: entry.color }]} />
            <View>
              <Text variant="caption" tone="muted">
                {entry.label}
              </Text>
              <Text variant="monoData" tone="heading">
                {format(entry.grams)}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {totals.unusedGrams > 0 ? (
        <Text variant="bodySm" tone="heading">
          {t('trips.summary.tip', { weight: format(totals.unusedGrams) })}
        </Text>
      ) : null}
      {totals.withoutWeight > 0 ? (
        <Text variant="caption" tone="muted">
          {t('trips.summary.missing', { missing: totals.withoutWeight })}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: spacing.md, gap: spacing.md },
  bar: { height: 10, borderRadius: radius.full, overflow: 'hidden', flexDirection: 'row' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  legendItem: { flex: 1, minWidth: 90, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
