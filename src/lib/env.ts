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
  /** Öffentlicher Account-Hash von Cloudflare Images (steckt in jeder Bild-URL). Leer: Bilder zeigen Platzhalter. */
  cfImagesAccountHash: string;
  /** Öffentliche Sentry-Adresse (DSN) für Absturzberichte. Leer: Fehler-Tracking bleibt aus. */
  sentryDsn: string;
  /** Namen der Variablen, die fehlen. Leer, wenn die App voll konfiguriert ist. */
  missing: string[];
}

export function readEnv(source: {
  EXPO_PUBLIC_SUPABASE_URL?: string;
  EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
  EXPO_PUBLIC_API_URL?: string;
  EXPO_PUBLIC_CF_IMAGES_ACCOUNT_HASH?: string;
  EXPO_PUBLIC_SENTRY_DSN?: string;
}): AppEnv {
  const supabaseUrl = source.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const supabaseAnonKey = source.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';
  const apiUrl = (source.EXPO_PUBLIC_API_URL?.trim() || DEFAULT_API_URL).replace(/\/+$/, '');

  const cfImagesAccountHash = source.EXPO_PUBLIC_CF_IMAGES_ACCOUNT_HASH?.trim() ?? '';

  const sentryDsn = source.EXPO_PUBLIC_SENTRY_DSN?.trim() ?? '';

  const missing: string[] = [];
  if (!supabaseUrl) missing.push('EXPO_PUBLIC_SUPABASE_URL');
  if (!supabaseAnonKey) missing.push('EXPO_PUBLIC_SUPABASE_ANON_KEY');

  return { supabaseUrl, supabaseAnonKey, apiUrl, cfImagesAccountHash, sentryDsn, missing };
}

export const env: AppEnv = readEnv({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
  EXPO_PUBLIC_CF_IMAGES_ACCOUNT_HASH: process.env.EXPO_PUBLIC_CF_IMAGES_ACCOUNT_HASH,
  EXPO_PUBLIC_SENTRY_DSN: process.env.EXPO_PUBLIC_SENTRY_DSN,
});

export const isConfigured = env.missing.length === 0;
