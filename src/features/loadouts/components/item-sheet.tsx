import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { FormSection, SwitchRow } from '@/components/ui/form';
import { Icon } from '@/components/ui/icon';
import { Stepper } from '@/components/ui/stepper';
import { Text } from '@/components/ui/text';
import { Thumbnail } from '@/components/ui/thumbnail';
import { formatWeight } from '@/lib/format';
import type { WeightDisplayUnit } from '@/lib/units';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import type { LoadoutItemChanges } from '../loadout';
import type { WeightEntry } from '../loadout-weight';

export interface ItemSheetProps {
  /** Der bearbeitete Eintrag; null schließt das Sheet. */
  item: WeightEntry | null;
  weightUnit: WeightDisplayUnit;
  locale: string;
  onChange: (item: WeightEntry, changes: LoadoutItemChanges) => void;
  onRemove: (item: WeightEntry) => void;
  /** Springt zum Teil im Inventar (nur bei verknüpften Einträgen). */
  onShowGear: (gearItemId: string) => void;
  onClose: () => void;
}

/** Einstellungen eines Packlisteneintrags: Stückzahl, Getragen/Verbrauchbar/Luxus, Entfernen. */
export function ItemSheet({ item, weightUnit, locale, onChange, onRemove, onShowGear, onClose }: ItemSheetProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={item !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: palette.background, paddingBottom: insets.bottom }]}>
        <View style={styles.header}>
          <View style={styles.headerSpacer} />
          <Text variant="subheading" style={styles.title} numberOfLines={1}>
            {t('loadouts.item.sheet.title')}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.done')} hitSlop={12} onPress={onClose} style={styles.headerButton}>
            <Icon name="check" size={18} color={palette.primary} />
          </Pressable>
        </View>

        {item ? (
          <ScrollView contentContainerStyle={styles.content} testID="item-sheet">
            <View style={styles.identity}>
              <Thumbnail uri={item.imageUri} size={64} fallbackIcon="gear" />
              <View style={styles.identityText}>
                <Text variant="heading" numberOfLines={2}>
                  {item.name ?? t('loadouts.item.unknown')}
                </Text>
                {item.brand ? (
                  <Text variant="body" tone="muted" numberOfLines={1}>
                    {item.brand}
                  </Text>
                ) : null}
              </View>
            </View>

            <FormSection>
              <Stepper
                testID="item-quantity"
                label={t('loadouts.item.sheet.quantity')}
                decreaseLabel={t('loadouts.item.sheet.decrease')}
                increaseLabel={t('loadouts.item.sheet.increase')}
                value={item.entry.quantity}
                onChange={(quantity) => onChange(item, { quantity })}
              />
              <View style={styles.weights}>
                <Fact label={t('loadouts.item.sheet.weightEach')} value={item.unitWeightGrams === null ? '–' : formatWeight(item.unitWeightGrams, weightUnit, locale)} />
                <Fact label={t('loadouts.item.sheet.weightTotal')} value={item.unitWeightGrams === null ? '–' : formatWeight(item.weightGrams, weightUnit, locale)} />
              </View>
            </FormSection>

            <FormSection>
              <SwitchRow
                testID="item-worn"
                label={t('loadouts.item.sheet.worn')}
                value={item.entry.isWorn}
                onValueChange={(isWorn) => onChange(item, { isWorn })}
              />
              <SwitchRow
                testID="item-consumable"
                label={t('loadouts.item.sheet.consumable')}
                value={item.entry.isConsumable}
                onValueChange={(isConsumable) => onChange(item, { isConsumable })}
              />
              <SwitchRow
                testID="item-luxury"
                label={t('loadouts.item.sheet.luxury')}
                value={item.entry.isLuxury}
                onValueChange={(isLuxury) => onChange(item, { isLuxury })}
              />
              <Text variant="caption" tone="muted">
                {t('loadouts.item.sheet.help')}
              </Text>
            </FormSection>

            {item.entry.gearItemId ? (
              <Button
                variant="secondary"
                title={t('loadouts.item.sheet.showInInventory')}
                onPress={() => onShowGear(item.entry.gearItemId as string)}
              />
            ) : null}

            <Pressable
              testID="item-remove"
              accessibilityRole="button"
              onPress={() => onRemove(item)}
              style={({ pressed }) => [styles.remove, pressed && { backgroundColor: palette.surfaceMuted }]}>
              <Text variant="body" tone="destructive">
                {t('loadouts.item.sheet.remove')}
              </Text>
            </Pressable>
          </ScrollView>
        ) : null}
      </View>
    </Modal>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant="monoData" tone="heading">
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  headerSpacer: { width: 44 },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center' },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  identityText: { flex: 1, gap: spacing.xxs },
  weights: { flexDirection: 'row', gap: spacing.md },
  fact: { flex: 1, gap: spacing.xxs },
  remove: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
});
