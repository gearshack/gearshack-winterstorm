import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Thumbnail } from '@/components/ui/thumbnail';
import { formatDate, formatWeight } from '@/lib/format';
import { cfImageUrl } from '@/lib/images';
import type { WeightDisplayUnit } from '@/lib/units';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import type { Loadout } from '../loadout';
import type { LoadoutWeights } from '../loadout-weight';

export interface LoadoutRowProps {
  loadout: Loadout;
  weights: LoadoutWeights | undefined;
  weightUnit: WeightDisplayUnit;
  locale: string;
  /** Anzeigenamen der Aktivitäten und Jahreszeiten, schon übersetzt. */
  tags: string[];
  onPress: (loadout: Loadout) => void;
}

function LoadoutRowBase({ loadout, weights, weightUnit, locale, tags, onPress }: LoadoutRowProps) {
  const { t } = useTranslation();
  const palette = usePalette();

  const stats = weights
    ? [
        t('loadouts.row.items', { items: weights.entries }),
        t('loadouts.row.base', { weight: formatWeight(weights.baseGrams, weightUnit, locale) }),
        t('loadouts.row.total', { weight: formatWeight(weights.totalGrams, weightUnit, locale) }),
      ].join(' · ')
    : '';
  const date = loadout.tripDate ? formatDate(loadout.tripDate, locale) : null;
  const summary = [loadout.name, tags.join(', '), date, stats].filter(Boolean).join('. ');

  return (
    <Pressable
      testID={`loadout-row-${loadout.id}`}
      accessibilityRole="button"
      accessibilityLabel={summary}
      accessibilityHint={t('loadouts.row.openHint')}
      onPress={() => onPress(loadout)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? palette.surfaceMuted : palette.surface, borderColor: palette.border },
      ]}>
      <Thumbnail uri={cfImageUrl(loadout.heroImageCfId, 'thumbnail')} size={72} fallbackIcon="loadout" rounded={radius.lg} />
      <View style={styles.text}>
        <Text variant="subheading" numberOfLines={1}>
          {loadout.name}
        </Text>
        {tags.length > 0 ? (
          <Text variant="bodySm" tone="muted" numberOfLines={1}>
            {tags.join(' · ')}
          </Text>
        ) : null}
        {date ? (
          <View style={styles.date}>
            <Icon name="calendar" size={12} color={palette.textMuted} />
            <Text variant="caption" tone="muted">
              {date}
            </Text>
          </View>
        ) : null}
        {stats ? (
          <Text variant="monoData" tone="muted" numberOfLines={1}>
            {stats}
          </Text>
        ) : null}
      </View>
      <Icon name="chevron" size={14} color={palette.textMuted} />
    </Pressable>
  );
}

export const LoadoutRow = memo(LoadoutRowBase);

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
  text: { flex: 1, gap: spacing.xxs },
  date: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
