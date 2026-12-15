import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { formatWeight } from '@/lib/format';
import type { WeightDisplayUnit } from '@/lib/units';
import { fontFamily, radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import type { GearTotals } from '../gear-list';

export interface SummaryCardProps {
  totals: GearTotals;
  weightUnit: WeightDisplayUnit;
  locale: string;
}

/** Kennzahlen der gerade angezeigten Teile: Einträge, Stückzahl, Gesamtgewicht. */
export function SummaryCard({ totals, weightUnit, locale }: SummaryCardProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const numbers = new Intl.NumberFormat(locale);

  return (
    <View style={[styles.card, { backgroundColor: palette.primaryTint }]} accessibilityRole="summary">
      <Stat label={t('inventory.summary.items')} value={numbers.format(totals.entries)} />
      <Stat label={t('inventory.summary.pieces')} value={numbers.format(totals.pieces)} />
      <Stat label={t('inventory.summary.weight')} value={formatWeight(totals.weightGrams, weightUnit, locale)} />
      {totals.withoutWeight > 0 ? (
        <Text variant="caption" tone="muted" style={styles.footnote}>
          {t('inventory.summary.missingWeight', { missing: totals.withoutWeight })}
        </Text>
      ) : null}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const palette = usePalette();
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="overline" tone="muted">
        {label}
      </Text>
      <Text variant="heading" style={{ color: palette.primary, fontFamily: fontFamily.display }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', flexWrap: 'wrap', borderRadius: radius.xl, padding: spacing.md, gap: spacing.md },
  stat: { flex: 1, minWidth: 80, gap: spacing.xxs },
  footnote: { width: '100%' },
});
