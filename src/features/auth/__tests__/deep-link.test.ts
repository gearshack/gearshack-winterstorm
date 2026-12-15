import { parseAuthCallbackUrl } from '../deep-link';

describe('parseAuthCallbackUrl', () => {
  it('liest den Code aus der Query', () => {
    expect(parseAuthCallbackUrl('gearshack://auth/callback?code=abc123')).toEqual({
      code: 'abc123',
      error: undefined,
      errorDescription: undefined,
    });
  });

  it('liest Fehler aus dem Fragment, inklusive Plus und Prozent-Kodierung', () => {
    const url =
      'gearshack://auth/callback#error=access_denied&error_description=User+cancelled%20login';
    expect(parseAuthCallbackUrl(url)).toEqual({
      code: undefined,
      error: 'access_denied',
      errorDescription: 'User cancelled login',
    });
  });

  it('funktioniert mit Expo-Go-URLs (exp://…/--/auth/callback)', () => {
    expect(parseAuthCallbackUrl('exp://192.168.0.5:8081/--/auth/callback?code=xyz').code).toBe('xyz');
  });

  it('fällt auf error_code zurück', () => {
    expect(parseAuthCallbackUrl('gearshack://auth/callback?error_code=otp_expired').error).toBe(
      'otp_expired',
    );
  });

  it('überspringt kaputte Kodierung und leere Teile', () => {
    expect(parseAuthCallbackUrl('gearshack://auth/callback?&bad=%E0%A4%A&code=ok&')).toMatchObject({
      code: 'ok',
    });
  });

  it('liefert für URLs ohne Parameter lauter undefined', () => {
    expect(parseAuthCallbackUrl('gearshack://auth/callback')).toEqual({
      code: undefined,
      error: undefined,
      errorDescription: undefined,
    });
  });
});
