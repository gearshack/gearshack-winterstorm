import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Thumbnail } from '@/components/ui/thumbnail';
import { categoryName, topCategoryId, type CategoryIndex } from '@/features/categories';
import { gearItemImage, type GearItem, type GearStatus } from '@/features/inventory/gear-item';
import { normalizeSearch } from '@/features/inventory/gear-list';
import { formatWeight } from '@/lib/format';
import type { WeightDisplayUnit } from '@/lib/units';
import { fontFamily, radius, spacing, typeScale } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

type StatusFilter = Extract<GearStatus, 'own' | 'wishlist'> | 'all';
const STATUS_FILTERS: readonly StatusFilter[] = ['own', 'wishlist', 'all'];

export interface GearPickerProps {
  visible: boolean;
  items: readonly GearItem[];
  /** Teile, die schon in der Packliste stehen. */
  excludedIds: ReadonlySet<string>;
  index: CategoryIndex;
  weightUnit: WeightDisplayUnit;
  locale: string;
  busy?: boolean;
  onConfirm: (gearItemIds: string[]) => void;
  onClose: () => void;
}

/**
 * Mehrfachauswahl aus dem Inventar. Bereits enthaltene Teile werden nicht angeboten.
 * Jedes Öffnen beginnt mit leerer Suche und Auswahl, auch wenn das Sheet nach "Hinzufügen" nur ausgeblendet wurde.
 */
export function GearPicker(props: GearPickerProps) {
  const [session, setSession] = useState(0);
  const [wasVisible, setWasVisible] = useState(props.visible);
  if (props.visible !== wasVisible) {
    // Zustand beim Rendern an die Eigenschaft anpassen (React-Muster statt Effekt): neue Sitzung = frischer Inhalt.
    setWasVisible(props.visible);
    if (props.visible) setSession((current) => current + 1);
  }

  return (
    <Modal visible={props.visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={props.onClose}>
      <PickerBody key={session} {...props} />
    </Modal>
  );
}

function PickerBody({ items, excludedIds, index, weightUnit, locale, busy = false, onConfirm, onClose }: GearPickerProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('own');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const candidates = useMemo(() => {
    const needle = normalizeSearch(query.trim());
    return items
      .filter((item) => !excludedIds.has(item.id))
      .filter((item) => (status === 'all' ? item.status !== 'sold' && item.status !== 'retired' : item.status === status))
      .filter((item) => needle === '' || normalizeSearch([item.name, item.brand, item.modelNumber].filter(Boolean).join(' ')).includes(needle))
      .sort((a, b) => a.name.localeCompare(b.name, locale, { sensitivity: 'base' }));
  }, [items, excludedIds, status, query, locale]);

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function confirm() {
    onConfirm([...selected]);
  }

  return (
    <>
      <View style={[styles.root, { backgroundColor: palette.background, paddingBottom: insets.bottom }]}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={12} onPress={onClose} style={styles.headerButton}>
            <Icon name="close" size={18} color={palette.textMuted} />
          </Pressable>
          <Text variant="subheading" style={styles.title} numberOfLines={1}>
            {t('loadouts.picker.title')}
          </Text>
          <Pressable
            testID="picker-confirm"
            accessibilityRole="button"
            accessibilityState={{ disabled: selected.size === 0 || busy }}
            disabled={selected.size === 0 || busy}
            hitSlop={12}
            onPress={confirm}
            style={styles.confirm}>
            <Text variant="body" style={{ color: selected.size === 0 || busy ? palette.textMuted : palette.primary, fontFamily: fontFamily.sansSemiBold }}>
              {selected.size === 0 ? t('loadouts.picker.add') : t('loadouts.picker.addSelected', { selected: selected.size })}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.search, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Icon name="search" size={16} color={palette.textMuted} />
          <TextInput
            testID="picker-search"
            value={query}
            onChangeText={setQuery}
            placeholder={t('loadouts.picker.search')}
            placeholderTextColor={palette.textMuted}
            accessibilityLabel={t('loadouts.picker.search')}
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
            style={[styles.searchInput, typeScale.body, { color: palette.text, fontFamily: fontFamily.sans }]}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chips}>
          {STATUS_FILTERS.map((option) => (
            <Chip
              key={option}
              label={option === 'all' ? t('inventory.filter.all') : t(`inventory.status.${option}`)}
              selected={status === option}
              onPress={() => setStatus(option)}
            />
          ))}
        </ScrollView>

        <FlatList
          data={candidates}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text variant="subheading" style={styles.centered}>
                {t('loadouts.picker.empty.title')}
              </Text>
              <Text variant="body" tone="muted" style={styles.centered}>
                {t('loadouts.picker.empty.message')}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isSelected = selected.has(item.id);
            const categoryId = topCategoryId(index, item);
            const category = categoryId ? index.byId.get(categoryId) : undefined;
            const weight = item.weightGrams === null ? null : formatWeight(item.weightGrams, weightUnit, locale);
            return (
              <Pressable
                testID={`picker-item-${item.id}`}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={[item.name, item.brand, weight, category ? categoryName(category, locale) : null].filter(Boolean).join(', ')}
                onPress={() => toggle(item.id)}
                style={({ pressed }) => [styles.row, { borderBottomColor: palette.border }, pressed && { backgroundColor: palette.surfaceMuted }]}>
                <Thumbnail uri={gearItemImage(item, 'thumbnail')} size={44} fallbackIcon="gear" />
                <View style={styles.rowText}>
                  <Text variant="body" tone="heading" numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text variant="caption" tone="muted" numberOfLines={1}>
                    {[item.brand, weight, category ? categoryName(category, locale) : null].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <View
                  style={[
                    styles.check,
                    { borderColor: isSelected ? palette.primary : palette.border, backgroundColor: isSelected ? palette.primary : 'transparent' },
                  ]}>
                  {isSelected ? <Icon name="check" size={13} color={palette.onPrimary} weight="bold" /> : null}
                </View>
              </Pressable>
            );
          }}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center' },
  confirm: { minWidth: 72, height: 44, alignItems: 'flex-end', justifyContent: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  searchInput: { flex: 1, minHeight: 44 },
  chipScroll: { flexGrow: 0 },
  chips: { gap: spacing.sm, padding: spacing.md },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  rowText: { flex: 1, gap: spacing.xxs },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl },
  centered: { textAlign: 'center' },
});
