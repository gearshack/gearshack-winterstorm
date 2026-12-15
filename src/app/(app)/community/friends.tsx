import { router, Stack } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { Avatar } from '@/features/community/components/avatar';
import { useRelativeTime } from '@/features/community/time';
import { FlagGate } from '@/features/flags/flag-gate';
import { useStartConversation } from '@/features/messaging/queries';
import { useFriendRequests, useFriends, useRemoveFriend, useRespondToFriendRequest, useWithdrawFriendRequest } from '@/features/social/friend-queries';
import { buildFriendItems, type Friend, type FriendRequest } from '@/features/social/friends';
import { showActionSheet } from '@/lib/action-sheet';
import { formatDate } from '@/lib/format';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function FriendsScreen() {
  return (
    <FlagGate flag="messaging" redirectTo="/community">
      <FriendsContent />
    </FlagGate>
  );
}

/** Freunde: eingehende Anfragen zum Annehmen oder Ablehnen, gesendete zum Zurückziehen und die Freundesliste (Antippen öffnet die Unterhaltung). */
function FriendsContent() {
  const { t, i18n } = useTranslation();
  const palette = usePalette();
  const relative = useRelativeTime();
  const friends = useFriends();
  const requests = useFriendRequests();
  const respond = useRespondToFriendRequest();
  const withdraw = useWithdrawFriendRequest();
  const remove = useRemoveFriend();
  const start = useStartConversation();

  const items = useMemo(() => buildFriendItems(requests.data ?? [], friends.data ?? []), [requests.data, friends.data]);
  const isLoading = (friends.isLoading || requests.isLoading) && items.length === 0;
  const isError = (friends.isError || requests.isError) && items.length === 0;
  const isRefetching = friends.isRefetching || requests.isRefetching;
  const refetch = () => {
    void friends.refetch();
    void requests.refetch();
  };
  const failed = useCallback(() => Alert.alert(t('friends.failed')), [t]);

  const openChat = useCallback(
    (friend: Friend) => start.mutate(friend.id, { onSuccess: (conversationId) => router.push(`/community/messages/${conversationId}`), onError: failed }),
    [start, failed],
  );

  const confirmRemove = useCallback(
    (friend: Friend) => {
      const name = friend.name ?? t('community.unknownMember');
      Alert.alert(t('friends.removeConfirm.title', { name }), t('friends.removeConfirm.message'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('friends.removeConfirm.confirm'), style: 'destructive', onPress: () => remove.mutate(friend.id, { onError: failed }) },
      ]);
    },
    [t, remove, failed],
  );

  const showOptions = useCallback(
    (friend: Friend) =>
      showActionSheet({
        title: friend.name ?? t('community.unknownMember'),
        cancelLabel: t('common.cancel'),
        actions: [
          { label: t('friends.message'), onPress: () => openChat(friend) },
          { label: t('friends.remove'), destructive: true, onPress: () => confirmRemove(friend) },
        ],
      }),
    [t, openChat, confirmRemove],
  );

  let empty;
  if (isLoading) {
    empty = (
      <LoadingGroup style={styles.skeletons}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} height={64} />
        ))}
      </LoadingGroup>
    );
  } else if (isError) {
    empty = <EmptyState icon="warning" title={t('friends.error.title')} message={t('friends.error.message')} actionLabel={t('common.retry')} onAction={refetch} />;
  } else {
    empty = <EmptyState icon="friends" title={t('friends.empty.title')} message={t('friends.empty.message')} />;
  }

  const renderRequest = (request: FriendRequest, direction: 'incoming' | 'outgoing') => (
    <View testID={`request-${request.id}`} style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Avatar name={request.name} uri={request.avatar} size={44} />
      <View style={styles.text}>
        <Text variant="subheading" numberOfLines={1}>
          {request.name ?? t('community.unknownMember')}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={2}>
          {direction === 'outgoing' ? [t('friends.pending'), request.createdAt ? relative(request.createdAt) : ''].filter(Boolean).join(' · ') : request.message || (request.createdAt ? relative(request.createdAt) : '')}
        </Text>
      </View>
      {direction === 'incoming' ? (
        <View style={styles.actions}>
          <Button testID={`accept-${request.id}`} title={t('friends.accept')} disabled={respond.isPending} onPress={() => respond.mutate({ requestId: request.id, accept: true }, { onError: failed })} style={styles.button} />
          <Button testID={`decline-${request.id}`} title={t('friends.decline')} variant="secondary" disabled={respond.isPending} onPress={() => respond.mutate({ requestId: request.id, accept: false }, { onError: failed })} style={styles.button} />
        </View>
      ) : (
        <Button testID={`withdraw-${request.id}`} title={t('friends.withdraw')} variant="secondary" disabled={withdraw.isPending} onPress={() => withdraw.mutate(request.id, { onError: failed })} style={styles.button} />
      )}
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: t('friends.title') }} />
      <FlatList
        testID="friends-list"
        data={items}
        keyExtractor={(item) => item.key}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={empty}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={palette.primary} />}
        renderItem={({ item }) => {
          if (item.kind === 'header') {
            return (
              <Text variant="overline" tone="muted" style={styles.header} accessibilityRole="header">
                {t(`friends.sections.${item.section}`)}
              </Text>
            );
          }
          if (item.kind === 'incoming' || item.kind === 'outgoing') return renderRequest(item.request, item.kind);
          const friend = item.friend;
          return (
            <FriendRow
              friend={friend}
              since={friend.since ? formatDate(friend.since, i18n.language) : null}
              onPress={openChat}
              onLongPress={showOptions}
            />
          );
        }}
      />
    </>
  );
}

function FriendRow({ friend, since, onPress, onLongPress }: { friend: Friend; since: string | null; onPress: (friend: Friend) => void; onLongPress: (friend: Friend) => void }) {
  const { t } = useTranslation();
  const palette = usePalette();
  const name = friend.name ?? t('community.unknownMember');
  return (
    <Pressable
      testID={`friend-${friend.id}`}
      accessibilityRole="button"
      accessibilityLabel={[name, since ? t('friends.since', { date: since }) : null].filter(Boolean).join(', ')}
      accessibilityHint={t('friends.rowHint')}
      onPress={() => onPress(friend)}
      onLongPress={() => onLongPress(friend)}
      style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Avatar name={friend.name} uri={friend.avatar} size={44} />
      <View style={styles.text}>
        <Text variant="subheading" numberOfLines={1}>
          {name}
        </Text>
        {since ? (
          <Text variant="caption" tone="muted">
            {t('friends.since', { date: since })}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, paddingBottom: spacing.xxl, flexGrow: 1 },
  skeletons: { gap: spacing.sm },
  separator: { height: spacing.sm },
  header: { marginTop: spacing.md, marginBottom: spacing.xs, paddingHorizontal: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, paddingLeft: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, minHeight: 64 },
  text: { flex: 1, gap: spacing.xxs },
  actions: { gap: spacing.xs },
  button: { minHeight: 44, paddingHorizontal: spacing.md },
});
