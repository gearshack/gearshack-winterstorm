import { router, Stack } from 'expo-router';
import { useCallback, useMemo, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { Chip } from '@/components/ui/chip';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useUserId } from '@/features/auth/use-user-id';
import { POST_TAGS, type BulletinPost, type PostTag } from '@/features/community/bulletin/bulletin';
import { useBlockedUserIds } from '@/features/community/blocks';
import { PostCard } from '@/features/community/bulletin/components/post-card';
import { useBulletinPosts } from '@/features/community/bulletin/queries';
import { FlagGate } from '@/features/flags/flag-gate';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function BoardScreen() {
  return (
    <FlagGate flag="community_bulletin" redirectTo="/community">
      <BoardContent />
    </FlagGate>
  );
}

function BoardContent() {
  const { t } = useTranslation();
  const palette = usePalette();
  const userId = useUserId();
  const [tag, setTag] = useState<PostTag | null>(null);
  const [typed, setTyped] = useState('');
  // Die Volltextsuche läuft auf dem Server: erst nach einer kurzen Tipp-Pause fragen.
  const search = useDebouncedValue(typed.trim(), 400);
  const filtered = tag !== null || search !== '';

  const { data, isLoading, isError, refetch, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } = useBulletinPosts({ tag, search });
  const { blocked } = useBlockedUserIds();
  // Beiträge blockierter Nutzer bleiben ausgeblendet (die Sperre gilt nur in der App-Anzeige, die Seiten kommen unverändert vom Server).
  const posts = useMemo(() => (data?.pages.flatMap((page) => page.posts) ?? []).filter((post) => !blocked.has(post.authorId)), [data, blocked]);

  const open = useCallback((post: BulletinPost) => router.push(`/community/board/${post.id}`), []);
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);

  const tags = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tags} testID="board-tags">
      <Chip label={t('community.tags.all')} selected={tag === null} onPress={() => setTag(null)} testID="tag-all" />
      {POST_TAGS.map((value) => (
        <Chip key={value} label={t(`community.tags.${value}`)} selected={tag === value} onPress={() => setTag(tag === value ? null : value)} testID={`tag-${value}`} />
      ))}
    </ScrollView>
  );

  let footer: ReactElement | undefined;
  if (isFetchingNextPage) {
    footer = <ActivityIndicator style={styles.footer} color={palette.primary} />;
  } else if (isFetchNextPageError) {
    footer = (
      <Pressable accessibilityRole="button" onPress={() => void fetchNextPage()} style={styles.footer}>
        <Text variant="bodySm" tone="primary" style={styles.footerText}>
          {t('community.board.loadMoreFailed')}
        </Text>
      </Pressable>
    );
  }

  let empty;
  if (isLoading) {
    empty = (
      <LoadingGroup style={styles.skeletons}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} height={132} />
        ))}
      </LoadingGroup>
    );
  } else if (isError && posts.length === 0) {
    empty = (
      <EmptyState icon="warning" title={t('community.board.error.title')} message={t('community.board.error.message')} actionLabel={t('common.retry')} onAction={() => void refetch()} />
    );
  } else if (filtered) {
    empty = <EmptyState icon="search" title={t('community.board.emptyFiltered.title')} message={t('community.board.emptyFiltered.message')} />;
  } else {
    empty = (
      <EmptyState
        icon="comment"
        title={t('community.board.empty.title')}
        message={t('community.board.empty.message')}
        actionLabel={t('community.board.empty.action')}
        onAction={() => router.push('/community/board/compose')}
      />
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: t('community.hub.board.title') }} />
      <Stack.SearchBar placeholder={t('community.board.searchPlaceholder')} autoCapitalize="none" onChangeText={(event) => setTyped(event.nativeEvent.text)} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="plus" accessibilityLabel={t('community.board.add')} onPress={() => router.push('/community/board/compose')} />
      </Stack.Toolbar>

      <FlatList
        testID="board-list"
        data={posts}
        keyExtractor={(post) => post.id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={tags}
        ListEmptyComponent={empty}
        refreshControl={<RefreshControl refreshing={isRefetching && !isFetchingNextPage} onRefresh={() => void refetch()} tintColor={palette.primary} />}
        onEndReached={loadMore}
        onEndReachedThreshold={0.6}
        ListFooterComponent={footer}
        renderItem={({ item }) => <PostCard post={item} isOwn={item.authorId === userId} onPress={open} />}
      />
    </>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.xxl, flexGrow: 1 },
  tags: { gap: spacing.sm, paddingVertical: spacing.sm },
  separator: { height: spacing.sm },
  skeletons: { gap: spacing.sm },
  footer: { paddingVertical: spacing.md, alignItems: 'center' },
  footerText: { textAlign: 'center' },
});
