import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Avatar } from '@/features/community/components/avatar';
import { useRelativeTime } from '@/features/community/time';
import { fontFamily, radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { conversationName, directPartner, typeLabelKey, type Conversation, type LastMessage } from '../messaging';

/** Einzeiliger Vorschautext der letzten Nachricht: bei Text der Text, sonst die Art ("Foto"); eigene Nachrichten beginnen mit "Du:". */
export function usePreviewText(myId: string): (last: LastMessage | null) => string {
  const { t } = useTranslation();
  return (last) => {
    if (!last) return t('messages.preview.none');
    const labelKey = typeLabelKey(last.type);
    const body = labelKey ? t(`messages.preview.${labelKey}`) : (last.content ?? '').replace(/\s+/g, ' ').trim();
    return last.senderId === myId ? t('messages.preview.you', { text: body }) : body;
  };
}

export interface ConversationRowProps {
  conversation: Conversation;
  myId: string;
  onPress: (conversation: Conversation) => void;
  onLongPress: (conversation: Conversation) => void;
}

/** Zeile der Unterhaltungsliste: Bild, Name, Vorschau, Zeit und Zähler der ungelesenen Nachrichten. */
export const ConversationRow = memo(function ConversationRow({ conversation, myId, onPress, onLongPress }: ConversationRowProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const relative = useRelativeTime();
  const preview = usePreviewText(myId)(conversation.lastMessage);

  const name = conversationName(conversation, myId) ?? t('messages.unknownConversation');
  const partner = directPartner(conversation, myId);
  const unread = conversation.unread > 0;
  const time = relative(conversation.lastMessage?.createdAt ?? conversation.updatedAt);

  return (
    <Pressable
      testID={`conversation-${conversation.id}`}
      accessibilityRole="button"
      accessibilityLabel={[name, unread ? t('messages.row.unread', { items: String(conversation.unread) }) : null, preview, time].filter(Boolean).join(', ')}
      accessibilityHint={t('messages.row.hint')}
      onPress={() => onPress(conversation)}
      onLongPress={() => onLongPress(conversation)}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? palette.surfaceMuted : palette.surface, borderColor: palette.border }]}>
      <Avatar name={name} uri={partner?.avatar ?? null} size={48} />
      <View style={styles.text}>
        <View style={styles.top}>
          <Text variant="subheading" numberOfLines={1} style={styles.name}>
            {name}
          </Text>
          <Text variant="caption" tone="muted">
            {time}
          </Text>
        </View>
        <View style={styles.bottom}>
          <Text variant="bodySm" tone={unread ? 'body' : 'muted'} numberOfLines={2} style={[styles.preview, unread && { fontFamily: fontFamily.sansSemiBold }]}>
            {preview}
          </Text>
          {conversation.muted ? <Icon name="mute" size={14} color={palette.textMuted} /> : null}
          {unread ? (
            <View style={[styles.unread, { backgroundColor: conversation.muted ? palette.textMuted : palette.primary }]}>
              <Text variant="caption" style={{ color: palette.onPrimary, fontFamily: fontFamily.sansSemiBold }}>
                {conversation.unread > 99 ? '99+' : String(conversation.unread)}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, minHeight: 72 },
  text: { flex: 1, gap: spacing.xxs },
  top: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  name: { flex: 1 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  preview: { flex: 1 },
  unread: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
