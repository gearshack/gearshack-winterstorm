import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useUserId } from '@/features/auth/use-user-id';
import { arrangeReplies, canEditPost, type BulletinPost, type BulletinReply } from '@/features/community/bulletin/bulletin';
import { useBlockedUserIds } from '@/features/community/blocks';
import { PostCard } from '@/features/community/bulletin/components/post-card';
import { ReplyRow } from '@/features/community/bulletin/components/reply-row';
import { useBulletinPost, useDeletePost, useDeleteReply, useReplies } from '@/features/community/bulletin/queries';
import { useModeration } from '@/features/community/moderation';
import { FlagGate } from '@/features/flags/flag-gate';
import { spacing } from '@/theme/tokens';

export default function PostDetailScreen() {
  return (
    <FlagGate flag="community_bulletin" redirectTo="/community">
      <PostDetailContent />
    </FlagGate>
  );
}

function PostDetailContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const userId = useUserId();
  const { data: post, isLoading } = useBulletinPost(id);
  const repliesQuery = useReplies(id);
  const removePost = useDeletePost();
  const removeReply = useDeleteReply();
  const moderate = useModeration();
  const { blocked } = useBlockedUserIds();

  // Antworten blockierter Nutzer bleiben ausgeblendet; Antworten darauf rücken auf die erste Ebene.
  const entries = useMemo(() => arrangeReplies((repliesQuery.data ?? []).filter((reply) => !blocked.has(reply.authorId))), [repliesQuery.data, blocked]);

  if (isLoading) {
    return (
      <View style={styles.loading} accessibilityLabel="loading" accessibilityRole="progressbar">
        <Skeleton height={140} />
        <Skeleton height={64} />
        <Skeleton height={64} />
      </View>
    );
  }

  // Ein blockierter Verfasser gilt wie ein gelöschter Beitrag.
  if (!post || (post.authorId !== userId && blocked.has(post.authorId))) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState icon="warning" title={t('community.detail.notFound')} message={t('community.detail.notFoundMessage')} actionLabel={t('common.back')} onAction={() => router.back()} />
      </>
    );
  }

  const current = post;
  const isOwn = current.authorId === userId;
  const editable = canEditPost(current, userId);

  function confirmDeletePost(target: BulletinPost) {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(t('community.detail.deleteTitle'), t('community.detail.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => removePost.mutate(target.id, { onSuccess: () => router.back(), onError: () => Alert.alert(t('community.detail.deleteFailed')) }),
      },
    ]);
  }

  function confirmDeleteReply(reply: BulletinReply) {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(t('community.detail.deleteReplyTitle'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => removeReply.mutate(reply, { onError: () => Alert.alert(t('community.detail.deleteReplyFailed')) }) },
    ]);
  }

  function openReply(parent: BulletinReply | null) {
    router.push({ pathname: '/community/board/compose', params: parent ? { postId: current.id, parentId: parent.id } : { postId: current.id } });
  }

  function replyOptions(reply: BulletinReply) {
    // Eigene Antworten löscht man, fremde meldet man.
    if (reply.authorId === userId) confirmDeleteReply(reply);
    else moderate({ type: 'reply', id: reply.id, authorId: reply.authorId, authorName: reply.authorName });
  }

  const header = (
    <View style={styles.header}>
      <PostCard post={current} isOwn={isOwn} />
      <Button testID="reply-to-post" title={t('community.detail.reply')} variant="secondary" onPress={() => openReply(null)} />
      <Text variant="overline" tone="muted" style={styles.repliesTitle} accessibilityRole="header">
        {t('community.detail.repliesTitle')}
      </Text>
    </View>
  );

  let empty = null;
  if (repliesQuery.isLoading) {
    empty = (
      <View style={styles.skeletons} accessibilityLabel="loading" accessibilityRole="progressbar">
        <Skeleton height={56} />
        <Skeleton height={56} />
      </View>
    );
  } else if (repliesQuery.isError) {
    empty = (
      <Pressable accessibilityRole="button" onPress={() => void repliesQuery.refetch()}>
        <Text variant="bodySm" tone="primary">
          {t('community.detail.repliesFailed')}
        </Text>
      </Pressable>
    );
  } else {
    empty = (
      <Text variant="bodySm" tone="muted">
        {t('community.detail.noReplies')}
      </Text>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <Stack.Toolbar placement="right">
        {isOwn ? (
          <Stack.Toolbar.Menu icon="ellipsis.circle">
            {editable ? (
              <Stack.Toolbar.MenuAction icon="pencil" onPress={() => router.push({ pathname: '/community/board/compose', params: { id: current.id } })}>
                {t('community.detail.edit')}
              </Stack.Toolbar.MenuAction>
            ) : null}
            <Stack.Toolbar.MenuAction icon="trash" destructive onPress={() => confirmDeletePost(current)}>
              {t('community.detail.delete')}
            </Stack.Toolbar.MenuAction>
          </Stack.Toolbar.Menu>
        ) : (
          <Stack.Toolbar.Button icon="flag" accessibilityLabel={t('community.detail.report')} onPress={() => moderate({ type: 'post', id: current.id, authorId: current.authorId, authorName: current.authorName })} />
        )}
      </Stack.Toolbar>

      <FlatList
        testID="post-detail"
        data={entries}
        keyExtractor={(entry) => entry.reply.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        renderItem={({ item }) => <ReplyRow entry={item} isOwn={item.reply.authorId === userId} onReply={openReply} onOptions={replyOptions} />}
      />
    </>
  );
}

const styles = StyleSheet.create({
  loading: { padding: spacing.md, gap: spacing.md },
  content: { padding: spacing.md, paddingBottom: spacing.xxl, flexGrow: 1 },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  repliesTitle: { marginTop: spacing.sm },
  skeletons: { gap: spacing.sm },
});
