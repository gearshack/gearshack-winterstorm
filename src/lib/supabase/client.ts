import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { env, isConfigured } from '@/lib/env';

import { secureStorage } from './secure-storage';

/**
 * Supabase-Client der App. Verwendet nur den öffentlichen anon-Key; alle
 * Zugriffe laufen unter RLS des angemeldeten Nutzers.
 *
 * Ohne Konfiguration (fehlende EXPO_PUBLIC_*-Variablen) wird ein Platzhalter
 * erzeugt, damit der Import nicht abstürzt. Die App blockiert in diesem Fall
 * schon im Root-Layout mit einem Konfigurationshinweis.
 */
export const supabase = createClient(
  isConfigured ? env.supabaseUrl : 'http://localhost:54321',
  isConfigured ? env.supabaseAnonKey : 'missing-anon-key',
  {
    auth: {
      storage: secureStorage,
      autoRefreshToken: true,
      persistSession: true,
      // In nativen Apps gibt es keine Session in der Browser-URL.
      detectSessionInUrl: false,
      // PKCE für Magic Link und OAuth: Der Code im Deep Link ist ohne den lokal
      // gespeicherten Verifier wertlos.
      flowType: 'pkce',
    },
  },
);

// Token-Erneuerung nur im Vordergrund laufen lassen (Empfehlung von Supabase für React Native).
if (isConfigured) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void supabase.auth.startAutoRefresh();
    } else {
      void supabase.auth.stopAutoRefresh();
    }
  });
  void supabase.auth.startAutoRefresh();
}
