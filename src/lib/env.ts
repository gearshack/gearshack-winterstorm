/**
 * Zugriff auf die öffentliche Konfiguration.
 *
 * Wichtig: Expo ersetzt `process.env.EXPO_PUBLIC_*` zur Build-Zeit nur, wenn
 * die Variable literal ausgeschrieben ist. Kein dynamischer Zugriff über
 * `process.env[name]`.
 */

const DEFAULT_API_URL = 'https://gearshack.app';

export interface AppEnv {
  supabaseUrl: string;
  supabaseAnonKey: string;
  apiUrl: string;
  /** Namen der Variablen, die fehlen. Leer, wenn die App voll konfiguriert ist. */
  missing: string[];
}

export function readEnv(source: {
  EXPO_PUBLIC_SUPABASE_URL?: string;
  EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
  EXPO_PUBLIC_API_URL?: string;
}): AppEnv {
  const supabaseUrl = source.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const supabaseAnonKey = source.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';
  const apiUrl = (source.EXPO_PUBLIC_API_URL?.trim() || DEFAULT_API_URL).replace(/\/+$/, '');

  const missing: string[] = [];
  if (!supabaseUrl) missing.push('EXPO_PUBLIC_SUPABASE_URL');
  if (!supabaseAnonKey) missing.push('EXPO_PUBLIC_SUPABASE_ANON_KEY');

  return { supabaseUrl, supabaseAnonKey, apiUrl, missing };
}

export const env: AppEnv = readEnv({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
});

export const isConfigured = env.missing.length === 0;
