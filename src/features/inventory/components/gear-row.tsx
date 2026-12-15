import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Thumbnail } from '@/components/ui/thumbnail';
import { formatWeight } from '@/lib/format';
import type { WeightDisplayUnit } from '@/lib/units';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { gearItemImage, type GearItem } from '../gear-item';

export interface GearRowProps {
  item: GearItem;
  weightUnit: WeightDisplayUnit;
  locale: string;
  /** Anzeigename der Kategorie, z. B. "Zelte". */
  categoryLabel?: string;
  onPress: (item: GearItem) => void;
  onToggleFavourite: (item: GearItem) => void;
}

function GearRowBase({ item, weightUnit, locale, categoryLabel, onPress, onToggleFavourite }: GearRowProps) {
  const { t } = useTranslation();
  const palette = usePalette();

  const weight = formatWeight(item.weightGrams, weightUnit, locale);
  const details = [item.weightGrams === null ? null : weight, item.quantity > 1 ? `×${item.quantity}` : null, categoryLabel]
    .filter(Boolean)
    .join(' · ');
  const summary = [item.name, item.brand, details].filter(Boolean).join(', ');

  return (
    <View style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Pressable
        testID={`gear-row-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={summary}
        accessibilityHint={t('inventory.row.openHint')}
        onPress={() => onPress(item)}
        style={({ pressed }) => [styles.main, pressed && { backgroundColor: palette.surfaceMuted }]}>
        <Thumbnail uri={gearItemImage(item, 'thumbnail')} size={60} fallbackIcon="gear" />
        <View style={styles.text}>
          <Text variant="subheading" numberOfLines={1}>
            {item.name}
          </Text>
          {item.brand ? (
            <Text variant="bodySm" tone="muted" numberOfLines={1}>
              {item.brand}
            </Text>
          ) : null}
          {details ? (
            <Text variant="monoData" tone="muted" numberOfLines={1}>
              {details}
            </Text>
          ) : null}
          {item.status !== 'own' ? <Badge label={t(`inventory.status.${item.status}`)} tone={item.status === 'wishlist' ? 'accent' : 'neutral'} /> : null}
        </View>
      </Pressable>
      <Pressable
        testID={`gear-favourite-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={item.isFavourite ? t('inventory.detail.unfavourite') : t('inventory.detail.favourite')}
        accessibilityState={{ selected: item.isFavourite }}
        hitSlop={8}
        onPress={() => onToggleFavourite(item)}
        style={styles.star}>
        <Icon name={item.isFavourite ? 'starFilled' : 'star'} size={20} color={item.isFavourite ? palette.accent : palette.textMuted} />
      </Pressable>
    </View>
  );
}

export const GearRow = memo(GearRowBase);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, overflow: 'hidden' },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm + 2 },
  text: { flex: 1, gap: spacing.xxs },
  star: { width: 48, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
});
