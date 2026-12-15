import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { fontFamily, radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { MESSAGE_MAX_LENGTH } from '../messaging';

export interface ComposerProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
}

/** Eingabezeile unter der Unterhaltung: mehrzeiliges Feld und runder Senden-Knopf. Der Zähler erscheint erst kurz vor der Grenze. */
export function Composer({ value, onChangeText, onSend }: ComposerProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const length = Array.from(value).length;
  const empty = value.trim() === '';
  const tooLong = length > MESSAGE_MAX_LENGTH;
  const nearLimit = length > MESSAGE_MAX_LENGTH * 0.9;

  return (
    <View style={[styles.wrapper, { backgroundColor: palette.background, borderColor: palette.border }]}>
      {nearLimit ? (
        <Text variant="caption" tone={tooLong ? 'destructive' : 'muted'} style={styles.counter}>
          {t('messages.thread.counter', { used: length, max: MESSAGE_MAX_LENGTH })}
        </Text>
      ) : null}
      <View style={styles.row}>
        <TextInput
          testID="message-input"
          accessibilityLabel={t('messages.thread.placeholder')}
          placeholder={t('messages.thread.placeholder')}
          placeholderTextColor={palette.textMuted}
          value={value}
          onChangeText={onChangeText}
          multiline
          style={[styles.input, { backgroundColor: palette.inputBackground, borderColor: palette.border, color: palette.text, fontFamily: fontFamily.sans }]}
        />
        <Pressable
          testID="message-send"
          accessibilityRole="button"
          accessibilityLabel={t('messages.thread.send')}
          accessibilityState={{ disabled: empty || tooLong }}
          disabled={empty || tooLong}
          onPress={onSend}
          style={[styles.send, { backgroundColor: empty || tooLong ? palette.border : palette.primary }]}>
          <Icon name="send" size={18} color={palette.onPrimary} weight="semibold" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  counter: { textAlign: 'right', marginBottom: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: { flex: 1, minHeight: 44, maxHeight: 140, borderWidth: StyleSheet.hairlineWidth, borderRadius: 22, paddingHorizontal: spacing.md, paddingTop: 11, paddingBottom: 11, fontSize: 16 },
  send: { width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
});
