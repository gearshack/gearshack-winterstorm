import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Avatar } from '@/features/community/components/avatar';
import { useRelativeTime } from '@/features/community/time';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import type { BulletinReply, ReplyEntry } from '../bulletin';

export interface ReplyRowProps {
  entry: ReplyEntry;
  isOwn: boolean;
  onReply: (reply: BulletinReply) => void;
  onOptions: (reply: BulletinReply) => void;
}

/** Antwort unter einem Beitrag; Antworten auf Antworten sind eingerückt und mit einer Linie markiert. */
export function ReplyRow({ entry, isOwn, onReply, onOptions }: ReplyRowProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const timeLabel = useRelativeTime();
  const { reply, level } = entry;
  const name = reply.authorName ?? t('community.unknownMember');

  return (
    <View
      testID={`reply-${reply.id}`}
      style={[styles.row, level === 1 && [styles.nested, { borderLeftColor: palette.border }]]}>
      <Avatar name={reply.authorName} uri={reply.authorAvatar} size={28} />
      <View style={styles.body}>
        <View style={styles.header} accessible accessibilityLabel={`${isOwn ? t('community.post.you') : name}, ${timeLabel(reply.createdAt)}`}>
          <Text variant="bodySm" numberOfLines={1} style={styles.name} tone="heading">
            {name}
          </Text>
          <Text variant="caption" tone="muted">
            {timeLabel(reply.createdAt)}
          </Text>
        </View>
        <Text variant="body" selectable>
          {reply.content}
        </Text>
        <View style={styles.actions}>
          <Pressable
            testID={`reply-to-${reply.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${t('community.detail.reply')}: ${name}`}
            hitSlop={8}
            onPress={() => onReply(reply)}>
            <Text variant="caption" tone="primary">
              {t('community.detail.reply')}
            </Text>
          </Pressable>
          <Pressable
            testID={`reply-options-${reply.id}`}
            accessibilityRole="button"
            accessibilityLabel={t('community.detail.replyOptions')}
            hitSlop={12}
            onPress={() => onOptions(reply)}>
            <Icon name="more" size={16} color={palette.textMuted} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm },
  nested: { marginLeft: spacing.lg, paddingLeft: spacing.sm, borderLeftWidth: 2 },
  body: { flex: 1, gap: spacing.xs },
  header: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  name: { flexShrink: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
