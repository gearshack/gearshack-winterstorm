import { isAppleCancelError, isUnknownUserOtpError, mapAuthError } from '../errors';

describe('mapAuthError', () => {
  it.each([
    ['invalid_credentials', 'auth.errors.invalidCredentials'],
    ['email_not_confirmed', 'auth.errors.emailNotConfirmed'],
    ['user_already_exists', 'auth.errors.emailInUse'],
    ['email_exists', 'auth.errors.emailInUse'],
    ['weak_password', 'auth.errors.weakPassword'],
    ['signup_disabled', 'auth.signupDisabledNotice'],
    ['over_request_rate_limit', 'auth.errors.rateLimited'],
    ['over_email_send_rate_limit', 'auth.errors.rateLimited'],
  ])('übersetzt Code %s', (code, expected) => {
    expect(mapAuthError({ code })).toBe(expected);
  });

  it('erkennt Netzwerkfehler', () => {
    expect(mapAuthError({ name: 'AuthRetryableFetchError' })).toBe('auth.errors.network');
    expect(mapAuthError(new TypeError('Network request failed'))).toBe('auth.errors.network');
  });

  it('nutzt den Rückfallwert bei unbekannten Fehlern', () => {
    expect(mapAuthError({ code: 'something_new' })).toBe('auth.errors.signInFailed');
    expect(mapAuthError('kaputt', 'auth.errors.registerFailed')).toBe('auth.errors.registerFailed');
    expect(mapAuthError(null)).toBe('auth.errors.signInFailed');
  });
});

describe('isUnknownUserOtpError', () => {
  it('erkennt Fälle, in denen die Adresse kein Konto hat', () => {
    expect(isUnknownUserOtpError({ code: 'otp_disabled' })).toBe(true);
    expect(isUnknownUserOtpError({ code: 'signup_disabled' })).toBe(true);
    expect(isUnknownUserOtpError({ code: 'user_not_found' })).toBe(true);
  });

  it('lässt andere Fehler durch', () => {
    expect(isUnknownUserOtpError({ code: 'over_email_send_rate_limit' })).toBe(false);
    expect(isUnknownUserOtpError(undefined)).toBe(false);
  });
});

describe('isAppleCancelError', () => {
  it('erkennt den Abbruch im Apple-Dialog', () => {
    expect(isAppleCancelError({ code: 'ERR_REQUEST_CANCELED' })).toBe(true);
    expect(isAppleCancelError({ code: 'ERR_REQUEST_FAILED' })).toBe(false);
    expect(isAppleCancelError(null)).toBe(false);
  });
});
