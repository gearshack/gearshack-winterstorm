import { Stack } from 'expo-router';

import { usePalette } from '@/theme/use-theme';

/** Navigationsstapel des Packlisten-Tabs: Liste → Detail, Formular als Sheet. */
export default function LoadoutsLayout() {
  const palette = usePalette();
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
