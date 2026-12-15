import { Redirect, Stack } from 'expo-router';
import { View } from 'react-native';

import { Skeleton } from '@/components/ui/skeleton';
import { useFeatureFlag } from '@/features/flags/queries';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

/**
 * Navigationsstapel des Touren-Tabs: Liste → Detail, Formular als Sheet.
 * Der Bereich folgt dem Schalter `trip_reports` des Webs: Ist er für den Nutzer aus, führt auch ein direkter Link zurück ins Inventar.
 */
export default function TripsLayout() {
  const palette = usePalette();
  const { enabled, isLoading } = useFeatureFlag('trip_reports');

  if (isLoading) {
    return (
      <View style={{ padding: spacing.md, gap: spacing.md }} accessibilityLabel="loading" accessibilityRole="progressbar">
        <Skeleton height={32} width="50%" />
        <Skeleton height={104} />
      </View>
    );
  }
  if (!enabled) return <Redirect href="/inventory" />;

  return (
    <Stack
      screenOptions={{
        headerTintColor: palette.primary,
        headerTitleStyle: { color: palette.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: palette.background },
      }}>
      <Stack.Screen name="index" options={{ headerLargeTitle: true, headerLargeTitleShadowVisible: false }} />
      <Stack.Screen name="[id]" options={{ headerBackButtonDisplayMode: 'minimal' }} />
      <Stack.Screen name="form" options={{ presentation: 'modal', gestureEnabled: false }} />
    </Stack>
  );
}
