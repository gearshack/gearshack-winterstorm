import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useTranslation } from 'react-i18next';

import { fontFamily, radius, spacing, typeScale } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { Text } from './text';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  /** Blendet für Passwortfelder einen Anzeigen/Verbergen-Schalter ein. */
  revealable?: boolean;
  /** Kurzer Zusatz rechts im Feld, z. B. die Einheit "g". */
  suffix?: string;
}

export function TextField({ label, error, revealable = false, suffix, secureTextEntry, ...inputProps }: TextFieldProps) {
  const palette = usePalette();
  const { t } = useTranslation();
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);

  const hidden = secureTextEntry && !(revealable && revealed);
  const borderColor = error ? palette.destructive : focused ? palette.primary : palette.border;

  return (
    <View style={styles.wrapper}>
      <Text variant="bodySm" tone="body" style={styles.label}>
        {label}
      </Text>
      <View style={[styles.field, { backgroundColor: palette.inputBackground, borderColor }]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={palette.textMuted}
          selectionColor={palette.primary}
          {...inputProps}
          secureTextEntry={hidden}
          onFocus={(event) => {
            setFocused(true);
            inputProps.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            inputProps.onBlur?.(event);
          }}
          style={[
            styles.input,
            typeScale.body,
            { color: palette.text, fontFamily: fontFamily.sans },
            inputProps.multiline && styles.multiline,
          ]}
        />
        {suffix ? (
          <Text variant="bodySm" tone="muted">
            {suffix}
          </Text>
        ) : null}
        {secureTextEntry && revealable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? t('auth.hidePassword') : t('auth.showPassword')}
            hitSlop={8}
            onPress={() => setRevealed((value) => !value)}>
            <Text variant="caption" tone="primary">
              {revealed ? t('auth.hidePassword') : t('auth.showPassword')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text variant="caption" tone="destructive" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  label: { fontFamily: fontFamily.sansMedium },
  field: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  input: { flex: 1, paddingVertical: spacing.sm },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
});
