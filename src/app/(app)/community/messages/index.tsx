import { router, Stack } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Skeleton } from '@/components/ui/skeleton';
import { useUserId } from '@/features/auth/use-user-id';
import { FlagGate } from '@/features/flags/flag-gate';
import { ConversationRow } from '@/features/messaging/components/conversation-row';
import { sortConversations, type Conversation } from '@/features/messaging/messaging';
import { useConversations, useSetConversationFlag } from '@/features/messaging/queries';
import { showActionSheet } from '@/lib/action-sheet';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function MessagesScreen() {
  return (
    <FlagGate flag="messaging" redirectTo="/community">
      <MessagesContent />
    </FlagGate>
  );
}

type MessagesView = 'inbox' | 'archived';

function MessagesContent() {
  const { t } = useTranslation();
  const palette = usePalette();
  const userId = useUserId();
  const [view, setView] = useState<MessagesView>('inbox');
  const { data, isLoading, isError, refetch, isRefetching } = useConversations();
  const setFlag = useSetConversationFlag();

  const hasArchived = (data ?? []).some((c) => c.archived);
  // Ist nichts mehr archiviert, verschwindet die Auswahl: dann zurück zum Eingang, sonst bliebe man im leeren Archiv hängen.
  const activeView: MessagesView = hasArchived ? view : 'inbox';
  const conversations = useMemo(() => sortConversations((data ?? []).filter((c) => c.archived === (activeView === 'archived'))), [data, activeView]);

  const open = useCallback((conversation: Conversation) => router.push(`/community/messages/${conversation.id}`), []);
  const openOptions = useCallback(
    (conversation: Conversation) =>
      showActionSheet({
        cancelLabel: t('common.cancel'),
        actions: [
          {
            label: conversation.muted ? t('messages.actions.unmute') : t('messages.actions.mute'),
            onPress: () => setFlag.mutate({ conversationId: conversation.id, flag: { is_muted: !conversation.muted } }, { onError: () => Alert.alert(t('messages.actions.failed')) }),
          },
          {
            label: conversation.archived ? t('messages.actions.unarchive') : t('messages.actions.archive'),
            onPress: () => setFlag.mutate({ conversationId: conversation.id, flag: { is_archived: !conversation.archived } }, { onError: () => Alert.alert(t('messages.actions.failed')) }),
          },
        ],
      }),
    [t, setFlag],
  );

  let empty;
  if (isLoading) {
    empty = (
      <LoadingGroup style={styles.skeletons}>
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} height={72} />
        ))}
      </LoadingGroup>
    );
  } else if (isError && !data) {
    empty = <EmptyState icon="warning" title={t('messages.error.title')} message={t('messages.error.message')} actionLabel={t('common.retry')} onAction={() => void refetch()} />;
  } else if (activeView === 'archived') {
    empty = <EmptyState icon="archive" title={t('messages.emptyArchived.title')} message={t('messages.emptyArchived.message')} />;
  } else {
    empty = <EmptyState icon="messages" title={t('messages.empty.title')} message={t('messages.empty.message')} actionLabel={t('messages.empty.action')} onAction={() => router.push('/community/messages/new')} />;
  }

  const filters = hasArchived ? (
    <View style={styles.filters}>
      <Chip label={t('messages.inbox')} selected={activeView === 'inbox'} onPress={() => setView('inbox')} testID="view-inbox" />
      <Chip label={t('messages.archived')} selected={activeView === 'archived'} onPress={() => setView('archived')} testID="view-archived" />
    </View>
  ) : undefined;

  return (
    <>
      <Stack.Screen options={{ title: t('messages.title') }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="square.and.pencil" accessibilityLabel={t('messages.compose')} onPress={() => router.push('/community/messages/new')} />
      </Stack.Toolbar>

      <FlatList
        testID="conversation-list"
        data={conversations}
        keyExtractor={(conversation) => conversation.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={filters}
        ListEmptyComponent={empty}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={palette.primary} />}
        renderItem={({ item }) => <ConversationRow conversation={item} myId={userId} onPress={open} onLongPress={openOptions} />}
      />
    </>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl, flexGrow: 1 },
  filters: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm },
  separator: { height: spacing.sm },
  skeletons: { gap: spacing.sm },
});
