import { Stack } from 'expo-router';

import { COMMUNITY_TAB_FLAGS } from '@/features/community/tab-flags';
import { FlagGate } from '@/features/flags/flag-gate';
import { usePalette } from '@/theme/use-theme';

/**
 * Navigationsstapel des Community-Tabs: Übersicht → Bereiche (Pinnwand, Nachrichten, Freunde, VIP, später Wiki, Shakedowns) → Detail.
 * Der Tab ist offen, wenn `community`, `messaging` oder `vip_area` im Web an ist; die einzelnen Bereiche prüfen zusätzlich ihren eigenen Schalter.
 */
export default function CommunityLayout() {
  const palette = usePalette();
  return (
    <FlagGate flag={COMMUNITY_TAB_FLAGS} redirectTo="/inventory">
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
        <Stack.Screen name="messages/index" options={{ headerLargeTitle: true, headerLargeTitleShadowVisible: false, headerBackButtonDisplayMode: 'minimal' }} />
        <Stack.Screen name="messages/[id]" options={{ headerBackButtonDisplayMode: 'minimal' }} />
        <Stack.Screen name="messages/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="friends" options={{ headerBackButtonDisplayMode: 'minimal' }} />
        <Stack.Screen name="vip/index" options={{ headerLargeTitle: true, headerLargeTitleShadowVisible: false, headerBackButtonDisplayMode: 'minimal' }} />
        <Stack.Screen name="vip/[slug]" options={{ headerBackButtonDisplayMode: 'minimal' }} />
        <Stack.Screen name="vip/loadout/[id]" options={{ headerBackButtonDisplayMode: 'minimal' }} />
      </Stack>
    </FlagGate>
  );
}
