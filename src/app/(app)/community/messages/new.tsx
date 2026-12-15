import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { Text } from '@/components/ui/text';
import { FlagGate } from '@/features/flags/flag-gate';
import { Avatar } from '@/features/community/components/avatar';
import { MessagingError } from '@/features/messaging/messaging';
import { useStartConversation, useUserSearch, USER_SEARCH_MIN_LENGTH, type FoundUser } from '@/features/messaging/queries';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { fontFamily, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function NewConversationScreen() {
  return (
    <FlagGate flag="messaging" redirectTo="/community">
      <NewConversationContent />
    </FlagGate>
  );
}

/** Neue Unterhaltung: Mitglied per Namen suchen und antippen. Wer nicht angeschrieben werden darf (Sperre, Privatsphäre), ist ausgegraut. */
function NewConversationContent() {
  const { t } = useTranslation();
  const palette = usePalette();
  const [typed, setTyped] = useState('');
  const term = useDebouncedValue(typed.trim(), 350);
  const search = useUserSearch(term);
  const start = useStartConversation();
  const searching = Array.from(term).length >= USER_SEARCH_MIN_LENGTH;

  function open(user: FoundUser) {
    if (!user.canMessage || start.isPending) return;
    start.mutate(user.id, {
      // Die Unterhaltung ersetzt diesen Bildschirm, damit "Zurück" zur Liste führt.
      onSuccess: (conversationId) => router.replace(`/community/messages/${conversationId}`),
      onError: (error) => Alert.alert(error instanceof MessagingError ? t('messages.new.notAllowed') : t('messages.new.startFailed')),
    });
  }

  let empty;
  if (!searching) {
    empty = (
      <Text variant="bodySm" tone="muted" style={styles.hint}>
        {typed.trim() === '' ? t('messages.new.hint') : t('messages.new.tooShort')}
      </Text>
    );
  } else if (search.isLoading) {
    empty = <ActivityIndicator style={styles.hint} color={palette.primary} />;
  } else if (search.isError) {
    empty = <EmptyState icon="warning" title={t('messages.new.error.title')} message={t('messages.new.error.message')} actionLabel={t('common.retry')} onAction={() => void search.refetch()} />;
  } else {
    empty = <EmptyState icon="search" title={t('messages.new.empty.title')} message={t('messages.new.empty.message')} />;
  }

  return (
    <>
      <Stack.Screen options={{ title: t('messages.new.title') }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button onPress={() => router.back()}>{t('common.cancel')}</Stack.Toolbar.Button>
      </Stack.Toolbar>

      <View style={styles.search}>
        <TextInput
          testID="user-search"
          accessibilityLabel={t('messages.new.searchPlaceholder')}
          placeholder={t('messages.new.searchPlaceholder')}
          placeholderTextColor={palette.textMuted}
          value={typed}
          onChangeText={setTyped}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={[styles.input, { backgroundColor: palette.inputBackground, borderColor: palette.border, color: palette.text, fontFamily: fontFamily.sans }]}
        />
      </View>

      <FlatList
        testID="user-results"
        data={searching ? (search.data ?? []) : []}
        keyExtractor={(user) => user.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={empty}
        renderItem={({ item }) => (
          <Pressable
            testID={`user-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={item.canMessage ? item.name : `${item.name}, ${t('messages.new.cannotMessage')}`}
            accessibilityState={{ disabled: !item.canMessage }}
            onPress={() => open(item)}
            style={({ pressed }) => [styles.row, { backgroundColor: pressed && item.canMessage ? palette.surfaceMuted : palette.surface, borderColor: palette.border, opacity: item.canMessage ? 1 : 0.55 }]}>
            <Avatar name={item.name} uri={item.avatar} size={40} />
            <View style={styles.rowText}>
              <Text variant="subheading" numberOfLines={1}>
                {item.name}
              </Text>
              {!item.canMessage ? (
                <Text variant="caption" tone="muted">
                  {t('messages.new.cannotMessage')}
                </Text>
              ) : null}
            </View>
            {start.isPending && start.variables === item.id ? <ActivityIndicator color={palette.primary} /> : null}
          </Pressable>
        )}
      />
    </>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  search: { padding: spacing.md, paddingBottom: spacing.sm },
  input: { minHeight: 44, borderWidth: StyleSheet.hairlineWidth, borderRadius: 22, paddingHorizontal: spacing.md, fontSize: 16 },
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl, flexGrow: 1 },
  separator: { height: spacing.sm },
  hint: { textAlign: 'center', padding: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, paddingLeft: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, minHeight: 56 },
  rowText: { flex: 1, gap: 2 },
});
