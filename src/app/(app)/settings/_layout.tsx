import { Stack } from 'expo-router';

import { usePalette } from '@/theme/use-theme';

/** Navigationsstapel des Einstellungen-Tabs: Übersicht → Profil, Einheiten, Blockierte, Konto löschen. */
export default function SettingsLayout() {
  const palette = usePalette();
  return (
    <Stack
      screenOptions={{
        headerTintColor: palette.primary,
        headerTitleStyle: { color: palette.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: palette.background },
        headerBackButtonDisplayMode: 'minimal',
      }}>
      <Stack.Screen name="index" options={{ headerLargeTitle: true, headerLargeTitleShadowVisible: false }} />
      <Stack.Screen name="profile" options={{ presentation: 'modal', gestureEnabled: false }} />
    </Stack>
  );
}
