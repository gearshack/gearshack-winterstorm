import { emailOnlySchema, signInSchema, signUpSchema, validate } from '../validation';

describe('validate', () => {
  it('akzeptiert eine gültige E-Mail (mit Leerzeichen drumherum)', () => {
    expect(validate(emailOnlySchema, { email: '  jyn@example.com ' })).toBeNull();
  });

  it('meldet eine ungültige E-Mail als Schlüssel', () => {
    expect(validate(emailOnlySchema, { email: 'kein-mail' })).toEqual({
      email: 'auth.errors.invalidEmail',
    });
  });

  it('verlangt beim Login ein Passwort, aber keine Mindestlänge', () => {
    expect(validate(signInSchema, { email: 'a@b.de', password: '' })).toEqual({
      password: 'auth.errors.passwordRequired',
    });
    expect(validate(signInSchema, { email: 'a@b.de', password: 'x' })).toBeNull();
  });

  it('verlangt bei der Registrierung mindestens 8 Zeichen', () => {
    expect(
      validate(signUpSchema, { email: 'a@b.de', password: '1234567', confirmPassword: '1234567' }),
    ).toEqual({ password: 'auth.errors.invalidPassword' });
  });

  it('prüft die Passwort-Wiederholung', () => {
    expect(
      validate(signUpSchema, { email: 'a@b.de', password: '12345678', confirmPassword: '12345679' }),
    ).toEqual({ confirmPassword: 'auth.passwordReset.passwordsDoNotMatch' });
    expect(
      validate(signUpSchema, { email: 'a@b.de', password: '12345678', confirmPassword: '12345678' }),
    ).toBeNull();
  });
});
