import { z } from 'zod';

/**
 * Validierungsschemas der Auth-Formulare. Die Fehlermeldungen sind
 * Übersetzungsschlüssel (siehe src/i18n/locales/*.json), keine Klartexte.
 */

export type ValidationKey =
  | 'auth.errors.invalidEmail'
  | 'auth.errors.passwordRequired'
  | 'auth.errors.invalidPassword'
  | 'auth.passwordReset.passwordsDoNotMatch';

/** Mindestlänge wie in der Web-App (Supabase-Auth-Konfiguration). */
export const MIN_PASSWORD_LENGTH = 8;

const email = z.string().trim().pipe(z.email('auth.errors.invalidEmail'));

export const emailOnlySchema = z.object({ email });

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'auth.errors.passwordRequired'),
});

export const signUpSchema = z
  .object({
    email,
    password: z.string().min(MIN_PASSWORD_LENGTH, 'auth.errors.invalidPassword'),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'auth.passwordReset.passwordsDoNotMatch',
  });

export type FieldErrors<Field extends string> = Partial<Record<Field, ValidationKey>>;

/** Liefert je Feld den Schlüssel der ersten Fehlermeldung, oder null bei gültiger Eingabe. */
export function validate<Field extends string>(
  schema: z.ZodType,
  input: Record<Field, string>,
): FieldErrors<Field> | null {
  const result = schema.safeParse(input);
  if (result.success) return null;

  const errors: FieldErrors<Field> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as Field | undefined;
    if (field && !errors[field]) errors[field] = issue.message as ValidationKey;
  }
  return errors;
}
