import { Stack } from 'expo-router';

import { usePalette } from '@/theme/use-theme';

export default function AuthLayout() {
  const palette = usePalette();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.background },
      }}
    />
  );
}
