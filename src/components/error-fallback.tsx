import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/empty-state';
import { reportError } from '@/lib/monitoring';
import { usePalette } from '@/theme/use-theme';

export interface ErrorFallbackProps {
  error: Error;
  retry: () => void | Promise<void>;
}

/**
 * Ersatzansicht, wenn beim Zeichnen eines Bildschirms ein Fehler auftritt (Fehlergrenze von Expo Router):
 * verständlicher Text in der Sprache der App und „Erneut versuchen“, statt eines weißen Bildschirms oder Absturzes.
 * Der Fehler geht an das Fehler-Tracking, falls aktiv; die Fehlermeldung selbst sieht der Nutzer nicht.
 */
export function ErrorFallback({ error, retry }: ErrorFallbackProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    reportError(error, 'error-boundary');
  }, [error]);

  return (
    <View style={[styles.root, { backgroundColor: palette.background, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <EmptyState icon="warning" title={t('common.error')} message={t('common.unknownError')} actionLabel={t('common.tryAgain')} onAction={() => void retry()} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, justifyContent: 'center' } });
