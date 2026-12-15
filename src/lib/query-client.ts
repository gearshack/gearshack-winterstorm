import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState } from 'react-native';

/**
 * Auf dem Gerät gibt es kein Fenster-Fokus-Ereignis: Die App meldet dem Cache selbst, wann sie in den Vordergrund kommt.
 * Dann laden aktive, veraltete Abfragen neu (z. B. neue Nachrichten, die in der Zwischenzeit eingetroffen sind).
 */
focusManager.setEventListener((handleFocus) => {
  const subscription = AppState.addEventListener('change', (state) => handleFocus(state === 'active'));
  return () => subscription.remove();
});

/** Gemeinsamer Cache für alle Server-Abfragen der App. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});
