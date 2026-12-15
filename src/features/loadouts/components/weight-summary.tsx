import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';
import { formatWeight } from '@/lib/format';
import type { WeightDisplayUnit } from '@/lib/units';
import { fontFamily, radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { packClass, type LoadoutWeights } from '../loadout-weight';

export interface WeightSummaryProps {
  weights: LoadoutWeights;
  weightUnit: WeightDisplayUnit;
  locale: string;
}

/**
 * Gewichtsübersicht einer Packliste: Basisgewicht groß mit Gewichtsklasse, darunter ein Balken, der
 * Basis, Getragenes und Verbrauchbares im Verhältnis zeigt, und die Einzelwerte.
 */
export function WeightSummary({ weights, weightUnit, locale }: WeightSummaryProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const format = (grams: number) => formatWeight(grams, weightUnit, locale);

  // Ein Teil, das getragen UND verbrauchbar ist, steht in beiden Summen, im Balken aber nur einmal.
  const consumableOnly = Math.max(0, weights.totalGrams - weights.baseGrams - weights.wornGrams);
  const segments = [
    { key: 'base', grams: weights.baseGrams, color: palette.primary },
    { key: 'worn', grams: weights.wornGrams, color: palette.accent },
    { key: 'consumable', grams: consumableOnly, color: palette.textMuted },
  ];

  const legend = [
    { key: 'base', label: t('loadouts.weight.base'), grams: weights.baseGrams, color: palette.primary },
    { key: 'worn', label: t('loadouts.weight.worn'), grams: weights.wornGrams, color: palette.accent },
    { key: 'consumable', label: t('loadouts.weight.consumable'), grams: weights.consumableGrams, color: palette.textMuted },
  ];

  const base = format(weights.baseGrams);
  const kind = t(`loadouts.packClass.${packClass(weights.baseGrams)}`);

  return (
    <View
      testID="weight-summary"
      accessible
      accessibilityLabel={`${t('loadouts.weight.base')}: ${base}, ${kind}. ${legend.map((entry) => `${entry.label}: ${format(entry.grams)}`).join(', ')}. ${t('loadouts.weight.total')}: ${format(weights.totalGrams)}`}
      style={[styles.card, { backgroundColor: palette.primaryTint }]}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <Text variant="overline" tone="muted">
            {t('loadouts.weight.base')}
          </Text>
          <Text
            variant="displayMd"
            style={{ color: palette.primary, fontFamily: fontFamily.display }}
            numberOfLines={1}
            adjustsFontSizeToFit
            accessibilityRole="text">
            {base}
          </Text>
        </View>
        {weights.entries > 0 ? <Badge label={kind} tone="primary" /> : null}
      </View>

      <View style={[styles.bar, { backgroundColor: palette.border }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {segments
          .filter((segment) => segment.grams > 0)
          .map((segment) => (
            <View key={segment.key} style={{ flex: segment.grams, backgroundColor: segment.color }} />
          ))}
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

      <View style={[styles.totalRow, { borderTopColor: palette.border }]}>
        <Text variant="bodySm" tone="muted">
          {t('loadouts.weight.total')}
        </Text>
        <Text variant="monoData" tone="heading">
          {format(weights.totalGrams)}
        </Text>
      </View>

      {weights.luxuryGrams > 0 ? (
        <Text variant="caption" tone="muted">
          {t('loadouts.weight.luxury', { weight: format(weights.luxuryGrams) })}
        </Text>
      ) : null}
      {weights.withoutWeight > 0 ? (
        <Text variant="caption" tone="muted">
          {t('loadouts.weight.missing', { missing: weights.withoutWeight })}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: spacing.md, gap: spacing.md },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  flex: { flex: 1 },
  bar: { height: 10, borderRadius: radius.full, overflow: 'hidden', flexDirection: 'row' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  legendItem: { flex: 1, minWidth: 90, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
});
