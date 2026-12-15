import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Avatar } from '@/features/community/components/avatar';
import { useRelativeTime } from '@/features/community/time';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import type { BulletinPost } from '../bulletin';

export interface PostCardProps {
  post: BulletinPost;
  isOwn: boolean;
  /** In der Liste: Tippen öffnet den Beitrag. In der Detailansicht nicht gesetzt. */
  onPress?: (post: BulletinPost) => void;
}

/** Beitrag der Pinnwand: Verfasser, Zeit, Schlagwort, Text und Zahl der Antworten. */
export function PostCard({ post, isOwn, onPress }: PostCardProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const timeLabel = useRelativeTime();
  const name = post.authorName ?? t('community.unknownMember');
  const time = timeLabel(post.createdAt);
  const tagLabel = post.tag ? t(`community.tags.${post.tag}`) : null;
  const repliesLabel = t('community.post.replies', { replies: post.replyCount });
  const inList = Boolean(onPress);

  return (
    <Card
      testID={`post-card-${post.id}`}
      onPress={onPress ? () => onPress(post) : undefined}
      accessibilityLabel={inList ? [name, time, tagLabel, post.content, repliesLabel].filter(Boolean).join(', ') : undefined}
      accessibilityHint={inList ? t('community.post.openHint') : undefined}>
      <View style={styles.header}>
        <Avatar name={post.authorName} uri={post.authorAvatar} />
        <View style={styles.headerText}>
          <View style={styles.nameRow}>
            <Text variant="subheading" numberOfLines={1} style={styles.name}>
              {name}
            </Text>
            {isOwn ? <Badge label={t('community.post.you')} tone="primary" /> : null}
          </View>
          <Text variant="caption" tone="muted">
            {time}
          </Text>
        </View>
        {tagLabel ? <Badge label={tagLabel} tone="accent" /> : null}
      </View>

      <Text variant="body" selectable={!inList}>
        {post.content}
      </Text>

      {post.linkedType ? (
        <View style={styles.inline}>
          <Icon name="link" size={14} color={palette.textMuted} />
          <Text variant="caption" tone="muted">
            {t(`community.post.linked.${post.linkedType === 'loadout' || post.linkedType === 'shakedown' ? post.linkedType : 'marketplace_item'}`)}
          </Text>
        </View>
      ) : null}

      {inList ? (
        <View style={styles.inline}>
          <Icon name="comment" size={14} color={palette.textMuted} />
          <Text variant="caption" tone="muted">
            {repliesLabel}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerText: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
