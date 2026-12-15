import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';
import { Thumbnail } from '@/components/ui/thumbnail';
import { formatWeight } from '@/lib/format';
import type { WeightDisplayUnit } from '@/lib/units';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import type { WeightEntry } from '../loadout-weight';

export interface ItemRowProps {
  item: WeightEntry;
  weightUnit: WeightDisplayUnit;
  locale: string;
  /** Ohne `onPress` ist die Zeile reine Anzeige (z. B. in einer fremden VIP-Packliste): kein Knopf, kein Hinweis. */
  onPress?: (item: WeightEntry) => void;
}

function ItemRowBase({ item, weightUnit, locale, onPress }: ItemRowProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const { entry } = item;

  const name = item.name ?? t('loadouts.item.unknown');
  const unitWeight = item.unitWeightGrams === null ? '–' : formatWeight(item.unitWeightGrams, weightUnit, locale);
  const total = item.unitWeightGrams === null ? '–' : formatWeight(item.weightGrams, weightUnit, locale);
  const details = entry.quantity > 1 ? `${unitWeight} × ${entry.quantity}` : unitWeight;
  const flags: { key: string; label: string; tone: 'neutral' | 'accent' }[] = [
    ...(entry.isWorn ? [{ key: 'worn', label: t('loadouts.item.worn'), tone: 'neutral' as const }] : []),
    ...(entry.isConsumable ? [{ key: 'consumable', label: t('loadouts.item.consumable'), tone: 'neutral' as const }] : []),
    ...(entry.isLuxury ? [{ key: 'luxury', label: t('loadouts.item.luxury'), tone: 'accent' as const }] : []),
  ];

  return (
    <Pressable
      testID={`loadout-item-${entry.id}`}
      accessibilityRole={onPress ? 'button' : undefined}
      accessible
      accessibilityLabel={[name, item.brand, entry.quantity > 1 ? `×${entry.quantity}` : null, total, ...flags.map((flag) => flag.label)].filter(Boolean).join(', ')}
      accessibilityHint={onPress ? t('loadouts.item.openHint') : undefined}
      disabled={!onPress}
      onPress={onPress ? () => onPress(item) : undefined}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed && onPress ? palette.surfaceMuted : palette.surface, borderColor: palette.border },
      ]}>
      <Thumbnail uri={item.imageUri} size={48} fallbackIcon="gear" />
      <View style={styles.text}>
        <Text variant="subheading" numberOfLines={1} tone={item.name ? undefined : 'muted'}>
          {name}
        </Text>
        {item.brand ? (
          <Text variant="bodySm" tone="muted" numberOfLines={1}>
            {item.brand}
          </Text>
        ) : null}
        {flags.length > 0 ? (
          <View style={styles.flags}>
            {flags.map((flag) => (
              <Badge key={flag.key} label={flag.label} tone={flag.tone} />
            ))}
          </View>
        ) : null}
      </View>
      <View style={styles.weight}>
        <Text variant="monoData" tone="heading">
          {total}
        </Text>
        {entry.quantity > 1 ? (
          <Text variant="caption" tone="muted">
            {details}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

export const ItemRow = memo(ItemRowBase);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg },
  text: { flex: 1, gap: spacing.xxs },
  flags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  weight: { alignItems: 'flex-end', gap: spacing.xxs },
});
