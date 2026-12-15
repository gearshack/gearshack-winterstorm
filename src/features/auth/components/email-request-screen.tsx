import { Link } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';

import { useAsyncAction } from '../use-async-action';
import { emailOnlySchema, validate } from '../validation';

import { AuthHeader } from './auth-header';

export interface EmailRequestScreenProps {
  title: string;
  description: string;
  submitLabel: string;
  successTitle: string;
  successMessage: string;
  /** Zusätzlicher Hinweis unter der Erfolgsmeldung. */
  successHint?: string;
  action: (email: string) => Promise<void>;
}

/**
 * Gemeinsame Maske für "Passwort vergessen" und "Anmeldelink senden":
 * E-Mail eingeben, absenden, neutrale Bestätigung (verrät nicht, ob ein Konto existiert).
 */
export function EmailRequestScreen({
  title,
  description,
  submitLabel,
  successTitle,
  successMessage,
  successHint,
  action,
}: EmailRequestScreenProps) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useAsyncAction('auth.errors.signInFailed');

  async function submit() {
    const errors = validate(emailOnlySchema, { email });
    setEmailError(errors?.email ? t(errors.email) : undefined);
    if (errors) return;
    const result = await run(async () => {
      await action(email);
      return true;
    });
    if (result) setSent(true);
  }

  return (
    <Screen>
      <AuthHeader title={title} subtitle={sent ? undefined : description} />

      {sent ? (
        <>
          <Notice tone="success" title={successTitle} message={successMessage} />
          {successHint ? (
            <Text variant="bodySm" tone="muted">
              {successHint}
            </Text>
          ) : null}
        </>
      ) : (
        <>
          {error ? <Notice tone="error" message={error} /> : null}
          <TextField
            label={t('auth.emailLabel')}
            placeholder={t('auth.emailPlaceholder')}
            value={email}
            onChangeText={setEmail}
            error={emailError}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={submit}
          />
          <Button title={submitLabel} onPress={submit} loading={busy} />
        </>
      )}

      <Link href="/sign-in" replace accessibilityRole="link">
        <Text variant="bodySm" tone="primary">
          {t('auth.backToSignIn')}
        </Text>
      </Link>
    </Screen>
  );
}
