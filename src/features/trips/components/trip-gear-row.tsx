import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { formatWeight } from '@/lib/format';
import type { WeightDisplayUnit } from '@/lib/units';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import type { TripGearItem } from '../trip';

export interface TripGearRowProps {
  item: TripGearItem;
  weightUnit: WeightDisplayUnit;
  locale: string;
  onToggle: (item: TripGearItem) => void;
}

/** Eine Zeile der Tour-Ausrüstung: Häkchen links, "genutzt" ein oder aus. */
function TripGearRowBase({ item, weightUnit, locale, onToggle }: TripGearRowProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const weight = item.weightGrams === null ? t('trips.gear.unknownWeight') : formatWeight(item.weightGrams, weightUnit, locale);

  return (
    <Pressable
      testID={`trip-gear-${item.id}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: item.wasUsed }}
      accessibilityLabel={[item.name, item.brand, weight].filter(Boolean).join(', ')}
      accessibilityHint={t('trips.gear.toggleHint')}
      onPress={() => onToggle(item)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? palette.surfaceMuted : palette.surface, borderColor: palette.border },
      ]}>
      <View
        style={[
          styles.check,
          { borderColor: item.wasUsed ? palette.primary : palette.border, backgroundColor: item.wasUsed ? palette.primary : 'transparent' },
        ]}>
        {item.wasUsed ? <Icon name="check" size={14} color={palette.onPrimary} weight="bold" /> : null}
      </View>
      <View style={styles.text}>
        <Text variant="subheading" numberOfLines={1} tone={item.wasUsed ? undefined : 'muted'}>
          {item.name}
        </Text>
        {item.brand ? (
          <Text variant="bodySm" tone="muted" numberOfLines={1}>
            {item.brand}
          </Text>
        ) : null}
      </View>
      <Text variant="monoData" tone={item.wasUsed ? 'heading' : 'muted'}>
        {weight}
      </Text>
    </Pressable>
  );
}

export const TripGearRow = memo(TripGearRowBase);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, padding: spacing.sm + 2, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xxs },
});
