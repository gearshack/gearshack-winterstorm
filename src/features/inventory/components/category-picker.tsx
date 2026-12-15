import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import {
  categoryName,
  childrenOf,
  searchCategories,
  type Category,
  type CategoryIndex,
} from '@/features/categories';
import { fontFamily, radius, spacing, typeScale } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export interface CategoryPickerProps {
  visible: boolean;
  index: CategoryIndex;
  locale: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onClose: () => void;
}

interface Entry {
  key: string;
  label: string;
  caption?: string;
  /** Tippen wählt die Kategorie aus (Ebene 2/3) oder steigt eine Ebene tiefer (Ebene 1/2 mit Kindern). */
  action: { type: 'select'; id: string } | { type: 'open'; id: string };
  selected: boolean;
}

/**
 * Auswahl der Kategorie als Sheet: erst durchblättern (Ebene 1 → 2 → 3) oder direkt suchen.
 * Teile lassen sich auf Ebene 2 oder 3 einordnen; Ebene 1 dient nur zur Navigation.
 */
export function CategoryPicker({ visible, index, locale, selectedId, onSelect, onClose }: CategoryPickerProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [parentId, setParentId] = useState<string | null>(null);

  const parent = parentId ? index.byId.get(parentId) : undefined;
  const searching = query.trim() !== '';

  const entries = useMemo<Entry[]>(() => {
    if (searching) {
      return searchCategories(index, query, locale).map(({ category, breadcrumb }) => ({
        key: category.id,
        label: categoryName(category, locale),
        caption: breadcrumb,
        action: { type: 'select', id: category.id },
        selected: category.id === selectedId,
      }));
    }
    return childrenOf(index, parentId, locale).map((category: Category) => {
      const hasChildren = (index.children.get(category.id)?.length ?? 0) > 0;
      return {
        key: category.id,
        label: categoryName(category, locale),
        action: category.level < 3 && hasChildren ? { type: 'open', id: category.id } : { type: 'select', id: category.id },
        selected: category.id === selectedId,
      };
    });
  }, [searching, query, index, locale, parentId, selectedId]);

  function close() {
    setQuery('');
    setParentId(null);
    onClose();
  }

  function choose(id: string | null) {
    onSelect(id);
    close();
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View style={[styles.root, { backgroundColor: palette.background, paddingBottom: insets.bottom }]}>
        <View style={styles.header}>
          {parent && !searching ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
              hitSlop={12}
              onPress={() => setParentId(parent.parentId)}
              style={styles.headerButton}>
              <Icon name="back" size={18} color={palette.primary} />
            </Pressable>
          ) : (
            <View style={styles.headerButton} />
          )}
          <Text variant="subheading" style={styles.title} numberOfLines={1}>
            {parent && !searching ? categoryName(parent, locale) : t('inventory.category.title')}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} hitSlop={12} onPress={close} style={styles.headerButton}>
            <Icon name="close" size={18} color={palette.textMuted} />
          </Pressable>
        </View>

        <View style={[styles.search, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Icon name="search" size={16} color={palette.textMuted} />
          <TextInput
            testID="category-search"
            value={query}
            onChangeText={setQuery}
            placeholder={t('inventory.category.search')}
            placeholderTextColor={palette.textMuted}
            accessibilityLabel={t('inventory.category.search')}
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
            style={[styles.searchInput, typeScale.body, { color: palette.text, fontFamily: fontFamily.sans }]}
          />
        </View>

        <FlatList
          data={entries}
          keyExtractor={(entry) => entry.key}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            !searching && parent && parent.level >= 2 ? (
              <EntryRow
                label={t('inventory.category.useThis', { name: categoryName(parent, locale) })}
                selected={parent.id === selectedId}
                onPress={() => choose(parent.id)}
              />
            ) : !searching && selectedId ? (
              <EntryRow label={t('inventory.category.clear')} onPress={() => choose(null)} destructive />
            ) : undefined
          }
          ListEmptyComponent={
            searching ? (
              <Text variant="body" tone="muted" style={styles.empty}>
                {t('inventory.category.noResults')}
              </Text>
            ) : undefined
          }
          renderItem={({ item: entry }) => (
            <EntryRow
              label={entry.label}
              caption={entry.caption}
              selected={entry.selected}
              chevron={entry.action.type === 'open'}
              onPress={() => (entry.action.type === 'open' ? setParentId(entry.action.id) : choose(entry.action.id))}
            />
          )}
        />
      </View>
    </Modal>
  );
}

function EntryRow(props: {
  label: string;
  caption?: string;
  selected?: boolean;
  chevron?: boolean;
  destructive?: boolean;
  onPress: () => void;
}) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: props.selected }}
      accessibilityLabel={props.caption ? `${props.label}, ${props.caption}` : props.label}
      onPress={props.onPress}
      style={({ pressed }) => [styles.entry, { borderBottomColor: palette.border }, pressed && { backgroundColor: palette.surfaceMuted }]}>
      <View style={styles.entryText}>
        <Text variant="body" tone={props.destructive ? 'destructive' : 'heading'}>
          {props.label}
        </Text>
        {props.caption ? (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {props.caption}
          </Text>
        ) : null}
      </View>
      {props.selected ? <Icon name="check" size={16} color={palette.primary} /> : null}
      {props.chevron ? <Icon name="chevron" size={14} color={palette.textMuted} /> : null}
    </Pressable>
  );
}


const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  headerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, textAlign: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  searchInput: { flex: 1, paddingVertical: spacing.sm },
  list: { paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  entry: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  entryText: { flex: 1, gap: 2 },
  empty: { textAlign: 'center', paddingVertical: spacing.xl },
});
