import { QueryClient } from '@tanstack/react-query';

/** Gemeinsamer Cache für alle Server-Abfragen der App. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false, // gilt nur im Web; auf dem Gerät steuert AppState das Verhalten
    },
  },
});
