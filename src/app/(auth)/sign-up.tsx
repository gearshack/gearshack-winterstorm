import { Link } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { signInWithApple, signInWithGoogle, signUpWithPassword } from '@/features/auth/actions';
import { AuthHeader } from '@/features/auth/components/auth-header';
import { OrDivider, SocialButtons } from '@/features/auth/components/social-buttons';
import { useAsyncAction } from '@/features/auth/use-async-action';
import { usePublicSignupEnabled } from '@/features/auth/use-public-signup';
import { signUpSchema, validate, type FieldErrors } from '@/features/auth/validation';
import { env } from '@/lib/env';
import { spacing } from '@/theme/tokens';

export default function SignUpScreen() {
  const { t, i18n } = useTranslation();
  const { enabled: signupEnabled, isLoading: flagLoading } = usePublicSignupEnabled();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<'email' | 'password' | 'confirmPassword'>>({});
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const { busy, error, run } = useAsyncAction('auth.errors.registerFailed');
  const [socialBusy, setSocialBusy] = useState<'apple' | 'google' | null>(null);

  async function submit() {
    const errors = validate(signUpSchema, { email, password, confirmPassword });
    setFieldErrors(errors ?? {});
    if (errors) return;
    const outcome = await run(() => signUpWithPassword(email, password));
    if (outcome === 'confirmation-required') setConfirmationEmail(email.trim());
    // Bei 'signed-in' übernimmt der Session-Guard im Root-Layout.
  }

  async function social(provider: 'apple' | 'google') {
    setSocialBusy(provider);
    try {
      await run(provider === 'apple' ? signInWithApple : signInWithGoogle);
    } finally {
      setSocialBusy(null);
    }
  }

  if (!flagLoading && !signupEnabled) {
    return (
      <Screen>
        <AuthHeader title={t('auth.registerTitle')} />
        <Notice tone="info" message={t('auth.signupDisabledNotice')} />
        <Button
          title={t('auth.waitlistLink')}
          onPress={() => void WebBrowser.openBrowserAsync(`${env.apiUrl}/${i18n.language}/coming-soon`)}
        />
        <Link href="/sign-in" replace accessibilityRole="link">
          <Text variant="bodySm" tone="primary">
            {t('auth.backToSignIn')}
          </Text>
        </Link>
      </Screen>
    );
  }

  if (confirmationEmail) {
    return (
      <Screen>
        <AuthHeader title={t('auth.confirmation.checkEmail')} />
        <Notice tone="success" message={t('auth.confirmation.sentTo', { email: confirmationEmail })} />
        <Link href="/sign-in" replace accessibilityRole="link">
          <Text variant="bodySm" tone="primary">
            {t('auth.backToSignIn')}
          </Text>
        </Link>
      </Screen>
    );
  }

  const anyBusy = busy || socialBusy !== null;

  return (
    <Screen>
      <AuthHeader title={t('auth.registerTitle')} subtitle={t('auth.registerSubtitle')} />

      {error ? <Notice tone="error" message={error} /> : null}

      <SocialButtons
        onApple={() => void social('apple')}
        onGoogle={() => void social('google')}
        disabled={anyBusy}
        googleLoading={socialBusy === 'google'}
      />

      <OrDivider />

      <View style={{ gap: spacing.md }}>
        <TextField
          label={t('auth.emailLabel')}
          placeholder={t('auth.emailPlaceholder')}
          value={email}
          onChangeText={setEmail}
          error={fieldErrors.email ? t(fieldErrors.email) : undefined}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="username"
          returnKeyType="next"
        />
        <TextField
          label={t('auth.passwordLabel')}
          placeholder={t('auth.createPasswordPlaceholder')}
          value={password}
          onChangeText={setPassword}
          error={fieldErrors.password ? t(fieldErrors.password) : undefined}
          secureTextEntry
          revealable
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="next"
        />
        <TextField
          label={t('auth.confirmPasswordLabel')}
          placeholder={t('auth.confirmPasswordPlaceholder')}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          error={fieldErrors.confirmPassword ? t(fieldErrors.confirmPassword) : undefined}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        <Button title={t('auth.registerButton')} onPress={submit} loading={busy} disabled={socialBusy !== null} />
      </View>

      <Text variant="bodySm" tone="muted">
        {t('auth.hasAccount')}{' '}
        <Link href="/sign-in" replace accessibilityRole="link">
          <Text variant="bodySm" tone="primary">
            {t('auth.signInLink')}
          </Text>
        </Link>
      </Text>
    </Screen>
  );
}
