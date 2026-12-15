import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { Loadout } from '@/features/loadouts/loadout';
import type { LoadoutWeights } from '@/features/loadouts/loadout-weight';
import { formatWeight } from '@/lib/format';
import type { WeightDisplayUnit } from '@/lib/units';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export interface LoadoutPickerProps {
  visible: boolean;
  loadouts: readonly Loadout[];
  weights: ReadonlyMap<string, LoadoutWeights>;
  /** Aktuell gewählte Packliste oder null für "keine". */
  selectedId: string | null;
  weightUnit: WeightDisplayUnit;
  locale: string;
  onSelect: (loadoutId: string | null) => void;
  onClose: () => void;
}

/** Einfachauswahl der Packliste für eine Tour. Antippen wählt und schließt. */
export function LoadoutPicker({ visible, loadouts, weights, selectedId, weightUnit, locale, onSelect, onClose }: LoadoutPickerProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const insets = useSafeAreaInsets();

  const sorted = [...loadouts].sort((a, b) => a.name.localeCompare(b.name, locale, { sensitivity: 'base' }));

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: palette.background, paddingBottom: insets.bottom }]}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={12} onPress={onClose} style={styles.headerButton}>
            <Icon name="close" size={18} color={palette.textMuted} />
          </Pressable>
          <Text variant="subheading" style={styles.title} numberOfLines={1}>
            {t('trips.picker.title')}
          </Text>
          <View style={styles.headerButton} />
        </View>

        <FlatList
          data={sorted}
          keyExtractor={(loadout) => loadout.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <Option
              testID="loadout-option-none"
              title={t('trips.picker.none')}
              subtitle={t('trips.picker.noneMessage')}
              selected={selectedId === null}
              onPress={() => onSelect(null)}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text variant="subheading" style={styles.centered}>
                {t('trips.picker.empty.title')}
              </Text>
              <Text variant="body" tone="muted" style={styles.centered}>
                {t('trips.picker.empty.message')}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const stats = weights.get(item.id);
            const subtitle = stats
              ? [t('trips.picker.items', { items: stats.entries }), t('loadouts.row.base', { weight: formatWeight(stats.baseGrams, weightUnit, locale) })].join(' · ')
              : undefined;
            return (
              <Option
                testID={`loadout-option-${item.id}`}
                title={item.name}
                subtitle={subtitle}
                selected={selectedId === item.id}
                onPress={() => onSelect(item.id)}
              />
            );
          }}
        />
      </View>
    </Modal>
  );
}

interface OptionProps {
  testID: string;
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
}

function Option({ testID, title, subtitle, selected, onPress }: OptionProps) {
  const palette = usePalette();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderBottomColor: palette.border }, pressed && { backgroundColor: palette.surfaceMuted }]}>
      <View style={styles.rowText}>
        <Text variant="body" tone="heading" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={[styles.radio, { borderColor: selected ? palette.primary : palette.border }]}>
        {selected ? <View style={[styles.radioDot, { backgroundColor: palette.primary }]} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center' },
  list: { paddingBottom: spacing.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  rowText: { flex: 1, gap: spacing.xxs },
  radio: { width: 24, height: 24, borderRadius: radius.full, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 12, height: 12, borderRadius: 6 },
  empty: { padding: spacing.xl, gap: spacing.sm },
  centered: { textAlign: 'center' },
});
