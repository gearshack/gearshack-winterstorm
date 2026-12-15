/**
 * Auswertung der Rückkehr-URLs von Supabase (Magic Link, OAuth, Bestätigungsmail).
 *
 * Beispiele:
 *   gearshack://auth/callback?code=abc
 *   gearshack://auth/callback?error=access_denied&error_description=...
 *   gearshack://auth/callback#error=access_denied&error_description=...
 *
 * Bewusst ohne URL/URLSearchParams: Die Hermes-Implementierung ist in Teilen
 * unvollständig, ein kleiner eigener Parser ist verlässlicher.
 */

export interface AuthCallbackParams {
  code?: string;
  error?: string;
  errorDescription?: string;
}

function parseQuery(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const pair of raw.split('&')) {
    if (!pair) continue;
    const separator = pair.indexOf('=');
    const rawKey = separator === -1 ? pair : pair.slice(0, separator);
    const rawValue = separator === -1 ? '' : pair.slice(separator + 1);
    try {
      result[decodeURIComponent(rawKey.replace(/\+/g, ' '))] = decodeURIComponent(
        rawValue.replace(/\+/g, ' '),
      );
    } catch {
      // Kaputte Prozent-Kodierung: Eintrag überspringen.
    }
  }
  return result;
}

export function parseAuthCallbackUrl(url: string): AuthCallbackParams {
  const hashIndex = url.indexOf('#');
  const beforeHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const hash = hashIndex === -1 ? '' : url.slice(hashIndex + 1);
  const queryIndex = beforeHash.indexOf('?');
  const query = queryIndex === -1 ? '' : beforeHash.slice(queryIndex + 1);

  const params = { ...parseQuery(hash), ...parseQuery(query) };
  return {
    code: params.code || undefined,
    error: params.error || params.error_code || undefined,
    errorDescription: params.error_description || undefined,
  };
}
