import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { env } from '@/lib/env';
import { supabase } from '@/lib/supabase/client';

import { parseAuthCallbackUrl, type AuthCallbackParams } from './deep-link';
import { isAppleCancelError, isUnknownUserOtpError } from './errors';

/**
 * Alle Anmeldewege der App. Funktionen werfen bei Fehlern; die Screens
 * übersetzen sie mit mapAuthError() in eine Meldung.
 *
 * Wichtig für den Betrieb: Die Rückkehr-URL (siehe getAuthRedirectUrl) muss in
 * Supabase unter Authentication > URL Configuration > Redirect URLs stehen.
 */

/** Deep Link zurück in die App: `gearshack://auth/callback` (in Expo Go `exp://…/--/auth/callback`). */
export function getAuthRedirectUrl(): string {
  return Linking.createURL('auth/callback');
}

export type AuthOutcome = 'signed-in' | 'cancelled';

// ---------------------------------------------------------------------------
// E-Mail und Passwort
// ---------------------------------------------------------------------------

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}

export type SignUpOutcome = 'signed-in' | 'confirmation-required';

export async function signUpWithPassword(email: string, password: string): Promise<SignUpOutcome> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: getAuthRedirectUrl() },
  });
  if (error) throw error;

  if (data.session) return 'signed-in';

  // Supabase meldet für bereits registrierte, unbestätigte Adressen einen
  // Scheinerfolg mit leerer identities-Liste (gleiche Erkennung wie in der Web-App).
  if (data.user && (data.user.identities?.length ?? 0) === 0) {
    throw Object.assign(new Error('User already registered'), { code: 'user_already_exists' });
  }
  return 'confirmation-required';
}

// ---------------------------------------------------------------------------
// Magic Link und Passwort-Reset
// ---------------------------------------------------------------------------

export async function sendMagicLink(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      emailRedirectTo: getAuthRedirectUrl(),
      // Konten entstehen nur über Registrierung, Apple oder Google (und dort unter dem public_signup-Gate).
      shouldCreateUser: false,
    },
  });
  if (error && !isUnknownUserOtpError(error)) throw error;
}

/**
 * Passwort-Reset über die bestehende, ratenbegrenzte Server-Route der Web-App.
 * Sie antwortet immer mit 200 (kein Hinweis, ob die Adresse existiert). Der
 * Link in der E-Mail führt auf die Web-Seite /<locale>/reset-password.
 */
export async function requestPasswordReset(email: string, locale: string): Promise<void> {
  const response = await fetch(`${env.apiUrl}/api/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), locale }),
  });
  if (!response.ok) {
    throw new Error(`Password reset request failed (HTTP ${response.status})`);
  }
}

// ---------------------------------------------------------------------------
// Deep-Link-Rückkehr (Magic Link, Bestätigungsmail, OAuth)
// ---------------------------------------------------------------------------

/** Tauscht den Code aus dem Deep Link gegen eine Session. */
export async function completeAuthFromParams(params: AuthCallbackParams): Promise<void> {
  if (params.error) {
    throw Object.assign(new Error(params.errorDescription ?? params.error), {
      code: params.error,
    });
  }
  if (!params.code) {
    throw new Error('Auth callback without code');
  }
  const { error } = await supabase.auth.exchangeCodeForSession(params.code);
  if (error) throw error;
}

export async function completeAuthFromUrl(url: string): Promise<void> {
  await completeAuthFromParams(parseAuthCallbackUrl(url));
}

// ---------------------------------------------------------------------------
// Google (Browser-basierter OAuth-Ablauf mit PKCE)
// ---------------------------------------------------------------------------

export async function signInWithGoogle(): Promise<AuthOutcome> {
  const redirectTo = getAuthRedirectUrl();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (!data.url) throw new Error('Supabase returned no OAuth URL');

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return 'cancelled';

  await completeAuthFromUrl(result.url);
  return 'signed-in';
}

// ---------------------------------------------------------------------------
// Sign in with Apple (nativ, iOS)
// ---------------------------------------------------------------------------

export async function isAppleSignInAvailable(): Promise<boolean> {
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function signInWithApple(): Promise<AuthOutcome> {
  // Nonce-Schutz gegen Replay: Apple bekommt den Hash, Supabase den Rohwert.
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    rawNonce,
  );

  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    if (!credential.identityToken) throw new Error('Apple returned no identity token');

    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
      nonce: rawNonce,
    });
    if (error) throw error;

    // Apple liefert den Namen nur bei der allerersten Anmeldung. Best effort sichern.
    const { givenName, middleName, familyName } = credential.fullName ?? {};
    const fullName = [givenName, middleName, familyName].filter(Boolean).join(' ');
    if (fullName) {
      await supabase.auth
        .updateUser({
          data: { full_name: fullName, given_name: givenName, family_name: familyName },
        })
        .catch(() => undefined);
    }
    return 'signed-in';
  } catch (error) {
    if (isAppleCancelError(error)) return 'cancelled';
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Abmelden
// ---------------------------------------------------------------------------

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
