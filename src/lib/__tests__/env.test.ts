import { readEnv } from '../env';

describe('readEnv', () => {
  it('meldet fehlende Pflichtvariablen', () => {
    expect(readEnv({}).missing).toEqual(['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY']);
  });

  it('ist vollständig, wenn Supabase konfiguriert ist; optionale Werte fehlen dann nicht', () => {
    const env = readEnv({ EXPO_PUBLIC_SUPABASE_URL: ' https://x.supabase.co ', EXPO_PUBLIC_SUPABASE_ANON_KEY: 'key' });
    expect(env.missing).toEqual([]);
    expect(env.supabaseUrl).toBe('https://x.supabase.co');
    expect(env.cfImagesAccountHash).toBe('');
    expect(env.sentryDsn).toBe('');
  });

  it('nimmt die Web-Adresse ohne Schrägstrich am Ende und fällt auf gearshack.app zurück', () => {
    expect(readEnv({ EXPO_PUBLIC_API_URL: 'https://example.com//' }).apiUrl).toBe('https://example.com');
    expect(readEnv({ EXPO_PUBLIC_API_URL: '  ' }).apiUrl).toBe('https://gearshack.app');
  });

  it('liest die Sentry-Adresse getrimmt', () => {
    expect(readEnv({ EXPO_PUBLIC_SENTRY_DSN: ' https://abc@o1.ingest.sentry.io/2 ' }).sentryDsn).toBe('https://abc@o1.ingest.sentry.io/2');
  });
});
