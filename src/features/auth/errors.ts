/**
 * Übersetzt Fehler aus Supabase Auth in Übersetzungsschlüssel.
 * Fehlercodes: https://supabase.com/docs/guides/auth/debugging/error-codes
 */

export type AuthErrorKey =
  | 'auth.errors.invalidCredentials'
  | 'auth.errors.emailNotConfirmed'
  | 'auth.errors.loginFailed'
  | 'auth.errors.registerFailed'
  | 'auth.errors.emailInUse'
  | 'auth.errors.weakPassword'
  | 'auth.errors.signInFailed'
  | 'auth.errors.rateLimited'
  | 'auth.errors.network'
  | 'auth.signupDisabledNotice';

interface ErrorLike {
  code?: unknown;
  name?: unknown;
  message?: unknown;
}

function asErrorLike(error: unknown): ErrorLike {
  return typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
}

export function mapAuthError(
  error: unknown,
  fallback: AuthErrorKey = 'auth.errors.signInFailed',
): AuthErrorKey {
  const { code, name, message } = asErrorLike(error);

  switch (code) {
    case 'invalid_credentials':
      return 'auth.errors.invalidCredentials';
    case 'email_not_confirmed':
      return 'auth.errors.emailNotConfirmed';
    case 'user_already_exists':
    case 'email_exists':
      return 'auth.errors.emailInUse';
    case 'weak_password':
      return 'auth.errors.weakPassword';
    case 'signup_disabled':
      return 'auth.signupDisabledNotice';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'auth.errors.rateLimited';
  }

  const text = typeof message === 'string' ? message : '';
  if (name === 'AuthRetryableFetchError' || /network request failed|failed to fetch/i.test(text)) {
    return 'auth.errors.network';
  }

  return fallback;
}

/**
 * Magic Link für unbekannte E-Mail-Adressen: Supabase meldet mit
 * shouldCreateUser=false einen Fehler. Die App behandelt das wie Erfolg, damit
 * nicht erkennbar wird, welche Adressen ein Konto haben (wie beim Passwort-Reset der Web-App).
 */
export function isUnknownUserOtpError(error: unknown): boolean {
  const { code } = asErrorLike(error);
  return code === 'otp_disabled' || code === 'signup_disabled' || code === 'user_not_found';
}

/** Nutzer hat den Apple-Dialog abgebrochen. Kein Fehler, der angezeigt werden soll. */
export function isAppleCancelError(error: unknown): boolean {
  return asErrorLike(error).code === 'ERR_REQUEST_CANCELED';
}
