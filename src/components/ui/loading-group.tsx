import type { PropsWithChildren } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

export interface LoadingGroupProps extends PropsWithChildren {
  style?: StyleProp<ViewStyle>;
}

/**
 * Fasst Lade-Platzhalter zu einem einzigen Element für Screenreader zusammen („Laden…“, in der Sprache der App).
 * Ohne `accessible` fände VoiceOver das Label nicht; die einzelnen Platzhalter bleiben für Screenreader verborgen.
 */
export function LoadingGroup({ style, children }: LoadingGroupProps) {
  const { t } = useTranslation();
  return (
    <View style={style} accessible accessibilityLabel={t('common.loading')} accessibilityRole="progressbar" accessibilityState={{ busy: true }}>
      {children}
    </View>
  );
}
