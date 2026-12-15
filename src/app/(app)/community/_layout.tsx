import { Stack } from 'expo-router';

import { FlagGate } from '@/features/flags/flag-gate';
import { usePalette } from '@/theme/use-theme';

/**
 * Navigationsstapel des Community-Tabs: Übersicht → Bereiche (Pinnwand, Wiki, Shakedowns) → Detail.
 * Der Bereich folgt dem Schalter `community` des Webs; die einzelnen Bereiche prüfen zusätzlich ihren eigenen Schalter.
 */
export default function CommunityLayout() {
  const palette = usePalette();
  return (
    <FlagGate flag="community" redirectTo="/inventory">
      <Stack
        screenOptions={{
          headerTintColor: palette.primary,
          headerTitleStyle: { color: palette.text },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: palette.background },
        }}>
        <Stack.Screen name="index" options={{ headerLargeTitle: true, headerLargeTitleShadowVisible: false }} />
        <Stack.Screen name="board/index" options={{ headerLargeTitle: true, headerLargeTitleShadowVisible: false, headerBackButtonDisplayMode: 'minimal' }} />
        <Stack.Screen name="board/[id]" options={{ headerBackButtonDisplayMode: 'minimal' }} />
        <Stack.Screen name="board/compose" options={{ presentation: 'modal', gestureEnabled: false }} />
      </Stack>
    </FlagGate>
  );
}
