import { useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useUserId } from '@/features/auth/use-user-id';
import { useBlockedUserIds } from '@/features/community/blocks';
import { FlagGate } from '@/features/flags/flag-gate';
import { FriendError } from '@/features/social/friends';
import { useFriendRequests, useFriends, useSendFriendRequest } from '@/features/social/friend-queries';
import { Composer } from '@/features/messaging/components/composer';
import { DaySeparator, MessageBubble } from '@/features/messaging/components/message-bubble';
import { buildThreadItems, conversationName, directPartner, flattenMessages, isPendingId, MessagingError, parseMessageInput, type Message } from '@/features/messaging/messaging';
import { useMessageModeration } from '@/features/messaging/moderation';
import {
  discardPendingMessage,
  useConversations,
  useDeleteMessage,
  useMarkConversationRead,
  useMessages,
  useSendMessage,
  useSetConversationFlag,
} from '@/features/messaging/queries';
import { showActionSheet } from '@/lib/action-sheet';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function ThreadScreen() {
  return (
    <FlagGate flag="messaging" redirectTo="/community">
      <ThreadContent />
    </FlagGate>
  );
}

function ThreadContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const palette = usePalette();
  const userId = useUserId();
  const client = useQueryClient();

  const conversations = useConversations();
  const conversation = conversations.data?.find((c) => c.id === id);
  const messagesQuery = useMessages(id);
  const { blocked } = useBlockedUserIds();
  const send = useSendMessage(id);
  const markRead = useMarkConversationRead();
  const setFlag = useSetConversationFlag();
  const remove = useDeleteMessage(id);
  const moderate = useMessageModeration();
  const friends = useFriends();
  const friendRequests = useFriendRequests();
  const sendFriendRequest = useSendFriendRequest();

  const [text, setText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const partner = conversation ? directPartner(conversation, userId) : null;
  const partnerBlocked = partner !== null && blocked.has(partner.id);
  const isGroup = conversation?.type === 'group';
  const title = conversation ? (conversationName(conversation, userId) ?? t('messages.unknownConversation')) : t('messages.unknownConversation');
  const names = useMemo(() => new Map((conversation?.participants ?? []).map((p) => [p.id, p.name])), [conversation]);

  // Beim Öffnen und bei jeder neuen Nachricht während man liest: als gelesen melden.
  const unread = conversation?.unread ?? 0;
  const { mutate: markAsRead } = markRead;
  useEffect(() => {
    if (id && unread > 0) markAsRead(id);
  }, [id, unread, markAsRead]);

  // Nachrichten blockierter Absender bleiben ausgeblendet (wie Beiträge in der Pinnwand).
  const items = useMemo(() => {
    const visible = flattenMessages(messagesQuery.data).filter((m) => m.senderId === userId || m.senderId === null || !blocked.has(m.senderId));
    return buildThreadItems(visible, { group: isGroup });
  }, [messagesQuery.data, blocked, userId, isGroup]);

  // "Als Freund hinzufügen" nur, wenn man es noch nicht ist und keine Anfrage an die Person offen ist.
  const canAddFriend =
    partner !== null &&
    friends.data !== undefined &&
    friendRequests.data !== undefined &&
    !friends.data.some((friend) => friend.id === partner.id) &&
    !friendRequests.data.some((request) => request.userId === partner.id);

  function addFriend() {
    if (!partner) return;
    sendFriendRequest.mutate(partner.id, {
      onSuccess: () => Alert.alert(t('messages.friend.sent')),
      onError: (error) => {
        const code = error instanceof FriendError ? error.code : 'unknown';
        Alert.alert(
          code === 'no_message_exchange'
            ? t('messages.friend.needExchange')
            : code === 'already_friends'
              ? t('messages.friend.alreadyFriends')
              : code === 'request_already_sent'
                ? t('messages.friend.alreadySent')
                : t('messages.friend.failed'),
        );
      },
    });
  }

  function submit() {
    const parsed = parseMessageInput(text);
    if (!parsed.ok) return;
    setNotice(null);
    setText('');
    send.mutate(
      { content: parsed.content, recipientId: partner?.id ?? null },
      { onError: (error) => setNotice(error instanceof MessagingError ? t('messages.thread.notAllowed') : t('messages.thread.sendFailed')) },
    );
  }

  const retry = useCallback(
    (message: Message) => {
      setNotice(null);
      send.mutate(
        { content: message.content ?? '', tempId: message.id, recipientId: partner?.id ?? null },
        { onError: (error) => setNotice(error instanceof MessagingError ? t('messages.thread.notAllowed') : t('messages.thread.sendFailed')) },
      );
    },
    [send, partner, t, setNotice],
  );

  const showOptions = useCallback(
    (message: Message) => {
      if (message.status === 'sending') return;
      const failedAlert = () => Alert.alert(t('messages.actions.failed'));
      if (message.status === 'failed') {
        showActionSheet({
          cancelLabel: t('common.cancel'),
          actions: [
            { label: t('messages.actions.retry'), onPress: () => retry(message) },
            { label: t('messages.actions.discard'), destructive: true, onPress: () => discardPendingMessage(client, userId, id, message.id) },
          ],
        });
        return;
      }
      if (isPendingId(message.id)) return;
      const own = message.senderId === userId;
      showActionSheet({
        cancelLabel: t('common.cancel'),
        actions: [
          { label: t('messages.actions.deleteForMe'), onPress: () => remove.mutate({ messageId: message.id, forAll: false }, { onError: failedAlert }) },
          ...(own
            ? [{ label: t('messages.actions.deleteForAll'), destructive: true, onPress: () => remove.mutate({ messageId: message.id, forAll: true }, { onError: failedAlert }) }]
            : message.senderId
              ? [{ label: t('messages.actions.report'), destructive: true, onPress: () => moderate({ userId: message.senderId!, userName: names.get(message.senderId!) ?? null, messageId: message.id }) }]
              : []),
        ],
      });
    },
    [t, retry, client, userId, id, remove, moderate, names],
  );

  const loadOlder = useCallback(() => {
    if (messagesQuery.hasNextPage && !messagesQuery.isFetchingNextPage && !messagesQuery.isFetchNextPageError) void messagesQuery.fetchNextPage();
  }, [messagesQuery]);

  const header = (
    <>
      <Stack.Screen options={{ title }} />
      {conversation ? (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Menu icon="ellipsis.circle">
            <Stack.Toolbar.MenuAction icon={conversation.muted ? 'bell' : 'bell.slash'} onPress={() => setFlag.mutate({ conversationId: conversation.id, flag: { is_muted: !conversation.muted } }, { onError: () => Alert.alert(t('messages.actions.failed')) })}>
              {conversation.muted ? t('messages.actions.unmute') : t('messages.actions.mute')}
            </Stack.Toolbar.MenuAction>
            <Stack.Toolbar.MenuAction
              icon="archivebox"
              onPress={() =>
                setFlag.mutate(
                  { conversationId: conversation.id, flag: { is_archived: !conversation.archived } },
                  { onSuccess: () => (conversation.archived ? undefined : router.back()), onError: () => Alert.alert(t('messages.actions.failed')) },
                )
              }>
              {conversation.archived ? t('messages.actions.unarchive') : t('messages.actions.archive')}
            </Stack.Toolbar.MenuAction>
            {canAddFriend ? (
              <Stack.Toolbar.MenuAction icon="person.badge.plus" onPress={addFriend}>
                {t('messages.friend.action')}
              </Stack.Toolbar.MenuAction>
            ) : null}
            {partner ? (
              <Stack.Toolbar.MenuAction icon="flag" destructive onPress={() => moderate({ userId: partner.id, userName: partner.name })}>
                {t('messages.report.titleUser', { name: partner.name ?? t('community.unknownMember') })}
              </Stack.Toolbar.MenuAction>
            ) : null}
          </Stack.Toolbar.Menu>
        </Stack.Toolbar>
      ) : null}
    </>
  );

  if (conversations.isLoading || (messagesQuery.isLoading && !messagesQuery.data)) {
    return (
      <>
        {header}
        <LoadingGroup style={styles.skeletons}>
          <Skeleton height={44} width="60%" />
          <Skeleton height={44} width="45%" />
          <Skeleton height={44} width="70%" />
        </LoadingGroup>
      </>
    );
  }
  if (!conversation && !conversations.isError) {
    return (
      <>
        {header}
        <EmptyState icon="messages" title={t('messages.thread.notFound.title')} message={t('messages.thread.notFound.message')} actionLabel={t('common.back')} onAction={() => router.back()} />
      </>
    );
  }
  if ((conversations.isError && !conversation) || (messagesQuery.isError && !messagesQuery.data)) {
    return (
      <>
        {header}
        <EmptyState
          icon="warning"
          title={t('messages.thread.error.title')}
          message={t('messages.thread.error.message')}
          actionLabel={t('common.retry')}
          onAction={() => {
            void conversations.refetch();
            void messagesQuery.refetch();
          }}
        />
      </>
    );
  }

  let footer;
  if (messagesQuery.isFetchingNextPage) {
    footer = <ActivityIndicator style={styles.footer} color={palette.primary} />;
  } else if (messagesQuery.isFetchNextPageError) {
    footer = (
      <Pressable accessibilityRole="button" onPress={() => void messagesQuery.fetchNextPage()} style={styles.footer}>
        <Text variant="bodySm" tone="primary" style={styles.footerText}>
          {t('messages.thread.loadOlderFailed')}
        </Text>
      </Pressable>
    );
  }

  return (
    <>
      {header}
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {items.length === 0 ? (
          <View style={styles.flex}>
            <EmptyState icon="messages" title={t('messages.thread.empty.title')} message={t('messages.thread.empty.message')} />
          </View>
        ) : (
          <FlatList
            testID="message-list"
            inverted
            data={items}
            keyExtractor={(item) => item.key}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
            onEndReached={loadOlder}
            onEndReachedThreshold={0.5}
            ListFooterComponent={footer}
            renderItem={({ item }) =>
              item.kind === 'day' ? (
                <DaySeparator date={item.date} locale={i18n.language} />
              ) : (
                <MessageBubble
                  message={item.message}
                  isOwn={item.message.senderId === userId}
                  senderName={item.showSender && item.message.senderId !== userId ? (names.get(item.message.senderId ?? '') ?? t('community.unknownMember')) : null}
                  locale={i18n.language}
                  onLongPress={showOptions}
                  onRetry={retry}
                />
              )
            }
          />
        )}
        {notice ? (
          <View style={styles.notice}>
            <Notice tone="error" message={notice} />
          </View>
        ) : null}
        {partnerBlocked ? (
          <View style={styles.notice}>
            <Notice tone="info" message={t('messages.thread.blocked')} />
          </View>
        ) : (
          <Composer value={text} onChangeText={setText} onSend={submit} />
        )}
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  skeletons: { padding: spacing.md, gap: spacing.md },
  content: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  footer: { paddingVertical: spacing.md, alignItems: 'center' },
  footerText: { textAlign: 'center' },
  notice: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
});
