import '@/i18n';

import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { ConfigErrorScreen } from '@/components/config-error-screen';
import { ErrorFallback } from '@/components/error-fallback';
import { SessionProvider, useSession } from '@/features/auth/session-provider';
import { env, isConfigured } from '@/lib/env';
import { useAppFonts } from '@/lib/fonts';
import { initMonitoring, wrapRoot } from '@/lib/monitoring';
import { queryClient } from '@/lib/query-client';
import { darkPalette, lightPalette } from '@/theme/tokens';

// Fehler-Tracking so früh wie möglich starten (nur mit gesetzter Sentry-Adresse, siehe src/lib/monitoring.ts).
initMonitoring();

// Splash bleibt stehen, bis Schriften und gespeicherte Session geladen sind.
void SplashScreen.preventAutoHideAsync();

/** Fehlergrenze für alle Bildschirme: zeigt eine verständliche Ersatzansicht statt eines Absturzes. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <ErrorFallback error={error} retry={retry} />;
}

function RootLayout() {
  if (!isConfigured) return <ConfigGate />;

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <AppShell />
      </SessionProvider>
    </QueryClientProvider>
  );
}

function ConfigGate() {
  useEffect(() => {
    SplashScreen.hide();
  }, []);
  return <ConfigErrorScreen missing={env.missing} />;
}

function useNavigationTheme() {
  const dark = useColorScheme() === 'dark';
  const base = dark ? DarkTheme : DefaultTheme;
  const palette = dark ? darkPalette : lightPalette;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: palette.primary,
      background: palette.background,
      card: palette.surface,
      text: palette.text,
      border: palette.border,
      notification: palette.accent,
    },
  };
}

function AppShell() {
  const [fontsLoaded, fontError] = useAppFonts();
  const { session, isLoading } = useSession();
  const theme = useNavigationTheme();

  // Schriften dürfen nie das Starten blockieren: Bei Ladefehler fällt die App auf Systemschriften zurück.
  const ready = (fontsLoaded || fontError !== null) && !isLoading;

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  return (
    <ThemeProvider value={theme}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={session !== null}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={session === null}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        {/* Immer erreichbar: Magic-Link-/OAuth-Rückkehr kommt vor der Anmeldung an. */}
        <Stack.Screen name="auth/callback" />
      </Stack>
    </ThemeProvider>
  );
}

export default wrapRoot(RootLayout);
