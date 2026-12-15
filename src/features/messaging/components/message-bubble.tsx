import { Image } from 'expo-image';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { formatDate, formatTime, parseDateOnly, toDateOnly } from '@/lib/format';
import { fontFamily, radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { typeLabelKey, type Message } from '../messaging';

/** Kurzer Text und Symbol für Nachrichten, die kein Text sind. Aus den Daten der Nachricht, soweit vorhanden (Ort, Ausrüstung). */
function attachmentInfo(message: Message): { icon: IconName; detail: string | null } {
  const meta = message.metadata;
  const text = (value: unknown) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null);
  switch (message.type) {
    case 'location':
      return { icon: 'location', detail: text(meta.place_name) };
    case 'gear_reference':
      return { icon: 'gear', detail: text(meta.name) };
    case 'trip_invitation':
      return { icon: 'trip', detail: text((meta.location as { name?: unknown } | undefined)?.name) };
    case 'gear_trade':
      return { icon: 'gear', detail: text(meta.conditions) };
    case 'image':
      return { icon: 'photo', detail: null };
    default:
      return { icon: 'comment', detail: null };
  }
}

export interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  /** Name des Absenders über der Blase (Gruppen). */
  senderName: string | null;
  locale: string;
  onLongPress: (message: Message) => void;
  onRetry: (message: Message) => void;
}

/** Eine Nachricht als Blase: eigene rechts in der Hauptfarbe, fremde links. Gescheiterte Nachrichten lassen sich antippen und erneut senden. */
export const MessageBubble = memo(function MessageBubble({ message, isOwn, senderName, locale, onLongPress, onRetry }: MessageBubbleProps) {
  const { t } = useTranslation();
  const palette = usePalette();

  const failed = message.status === 'failed';
  const background = isOwn ? palette.primary : palette.surfaceMuted;
  const color = isOwn ? palette.onPrimary : palette.text;
  const labelKey = typeLabelKey(message.type);
  const time = formatTime(message.createdAt, locale);
  const statusText = failed ? t('messages.thread.failed') : message.status === 'sending' ? t('messages.thread.sending') : time;

  let body;
  if (message.type === 'text') {
    body = (
      <Text variant="body" style={{ color }} selectable>
        {message.content ?? ''}
      </Text>
    );
  } else if (message.type === 'image' && message.mediaUrl) {
    body = <Image source={{ uri: message.mediaUrl }} style={styles.image} contentFit="cover" transition={150} accessibilityLabel={t('messages.preview.image')} />;
  } else {
    const info = attachmentInfo(message);
    body = (
      <View style={styles.attachment}>
        <Icon name={info.icon} size={18} color={color} />
        <View style={styles.attachmentText}>
          <Text variant="bodySm" style={{ color, fontFamily: fontFamily.sansSemiBold }}>
            {t(`messages.preview.${labelKey ?? 'unsupported'}`)}
          </Text>
          {info.detail ? (
            <Text variant="bodySm" style={{ color }} numberOfLines={3}>
              {info.detail}
            </Text>
          ) : null}
          {message.type === 'unsupported' || message.type === 'voice' ? (
            <Text variant="caption" style={{ color }}>
              {t('messages.thread.unsupportedHint')}
            </Text>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.line, isOwn ? styles.lineOwn : styles.lineOther]}>
      {senderName ? (
        <Text variant="caption" tone="muted" style={styles.sender}>
          {senderName}
        </Text>
      ) : null}
      <Pressable
        testID={`message-${message.id}`}
        accessibilityRole={failed ? 'button' : undefined}
        accessibilityLabel={`${isOwn ? t('messages.thread.you') : (senderName ?? '')}: ${message.content ?? t(`messages.preview.${labelKey ?? 'unsupported'}`)}, ${statusText}`}
        accessibilityHint={failed ? t('messages.thread.retryHint') : t('messages.thread.actionsHint')}
        onPress={failed ? () => onRetry(message) : undefined}
        onLongPress={() => onLongPress(message)}
        delayLongPress={300}
        style={[styles.bubble, { backgroundColor: background }, isOwn ? styles.bubbleOwn : styles.bubbleOther, failed && { borderColor: palette.destructive, borderWidth: 1 }]}>
        {body}
      </Pressable>
      <Text variant="caption" tone={failed ? 'destructive' : 'muted'} style={styles.meta}>
        {statusText}
      </Text>
    </View>
  );
});

export interface DaySeparatorProps {
  date: string;
  locale: string;
}

/** Trenner zwischen Tagen: "Heute", "Gestern" oder das Datum. */
export function DaySeparator({ date, locale }: DaySeparatorProps) {
  const { t } = useTranslation();
  const day = toDateOnly(new Date(date));
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const label = day === toDateOnly(today) ? t('messages.thread.today') : day === toDateOnly(yesterday) ? t('messages.thread.yesterday') : formatDate(parseDateOnly(day), locale);
  return (
    <View style={styles.day}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { maxWidth: '82%', marginVertical: 2 },
  lineOwn: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  lineOther: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  sender: { marginLeft: spacing.sm, marginBottom: 2 },
  bubble: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.xl },
  bubbleOwn: { borderBottomRightRadius: radius.sm },
  bubbleOther: { borderBottomLeftRadius: radius.sm },
  meta: { marginHorizontal: spacing.xs, marginTop: 2 },
  image: { width: 220, height: 220, borderRadius: radius.lg },
  attachment: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  attachmentText: { flexShrink: 1, gap: 2 },
  day: { alignSelf: 'center', paddingVertical: spacing.sm },
});
