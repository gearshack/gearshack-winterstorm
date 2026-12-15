import { Link } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { signInWithApple, signInWithGoogle, signInWithPassword } from '@/features/auth/actions';
import { AuthHeader } from '@/features/auth/components/auth-header';
import { OrDivider, SocialButtons } from '@/features/auth/components/social-buttons';
import { usePublicSignupEnabled } from '@/features/auth/use-public-signup';
import { useAsyncAction } from '@/features/auth/use-async-action';
import { signInSchema, validate, type FieldErrors } from '@/features/auth/validation';
import { spacing } from '@/theme/tokens';

export default function SignInScreen() {
  const { t } = useTranslation();
  const { enabled: signupEnabled } = usePublicSignupEnabled();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<'email' | 'password'>>({});
  const { busy, error, run } = useAsyncAction('auth.errors.loginFailed');
  const [socialBusy, setSocialBusy] = useState<'apple' | 'google' | null>(null);

  async function submit() {
    const errors = validate(signInSchema, { email, password });
    setFieldErrors(errors ?? {});
    if (errors) return;
    // Nach Erfolg wechselt der Session-Guard im Root-Layout automatisch in den App-Bereich.
    await run(() => signInWithPassword(email, password));
  }

  async function social(provider: 'apple' | 'google') {
    setSocialBusy(provider);
    try {
      await run(provider === 'apple' ? signInWithApple : signInWithGoogle);
    } finally {
      setSocialBusy(null);
    }
  }

  const anyBusy = busy || socialBusy !== null;

  return (
    <Screen>
      <AuthHeader title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')} />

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
          placeholder={t('auth.enterPasswordPlaceholder')}
          value={password}
          onChangeText={setPassword}
          error={fieldErrors.password ? t(fieldErrors.password) : undefined}
          secureTextEntry
          revealable
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        <Button title={t('auth.loginButton')} onPress={submit} loading={busy} disabled={socialBusy !== null} />
      </View>

      <View style={{ gap: spacing.sm }}>
        <Link href="/forgot-password" accessibilityRole="link">
          <Text variant="bodySm" tone="primary">
            {t('auth.forgotPassword')}
          </Text>
        </Link>
        <Link href="/magic-link" accessibilityRole="link">
          <Text variant="bodySm" tone="primary">
            {t('auth.magicLink.link')}
          </Text>
        </Link>
      </View>

      {signupEnabled ? (
        <Text variant="bodySm" tone="muted">
          {t('auth.noAccount')}{' '}
          <Link href="/sign-up" accessibilityRole="link">
            <Text variant="bodySm" tone="primary">
              {t('auth.signUpLink')}
            </Text>
          </Link>
        </Text>
      ) : (
        <Notice tone="info" message={t('auth.signupDisabledNotice')} />
      )}
    </Screen>
  );
}
