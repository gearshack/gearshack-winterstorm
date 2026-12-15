import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { completeAuthFromParams } from '@/features/auth/actions';
import { AuthHeader } from '@/features/auth/components/auth-header';
import { useSession } from '@/features/auth/session-provider';
import { usePalette } from '@/theme/use-theme';

/**
 * Ziel der Deep Links `gearshack://auth/callback?code=…`: Magic Link,
 * Bestätigungsmail und (auf Android) OAuth-Rückkehr. Tauscht den Code gegen
 * eine Session. Den Wechsel in den App-Bereich übernimmt der Session-Guard.
 */
export default function AuthCallbackScreen() {
  const { t } = useTranslation();
  const palette = usePalette();
  const { session } = useSession();
  const params = useLocalSearchParams<{
    code?: string;
    error?: string;
    error_code?: string;
    error_description?: string;
  }>();
  const [failed, setFailed] = useState(false);

  const { code, error, error_code: errorCode, error_description: errorDescription } = params;

  useEffect(() => {
    if (session) {
      router.replace('/');
      return;
    }

    let cancelled = false;
    completeAuthFromParams({ code, error: error ?? errorCode, errorDescription }).catch(() => {
      // Ein parallel laufender Ablauf (z. B. Browser-Rückkehr) kann den Code schon verbraucht haben.
      // Dann steht die Session gleich da und der Effekt oben leitet weiter.
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [session, code, error, errorCode, errorDescription]);

  if (!failed) {
    return (
      <Screen>
        <ActivityIndicator color={palette.primary} size="large" />
        <Text variant="bodySm" tone="muted" style={{ textAlign: 'center' }}>
          {t('common.loading')}
        </Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <AuthHeader title={t('auth.errors.signInFailed')} />
      <Notice tone="error" message={t('auth.errors.loginFailed')} />
      <Button title={t('auth.backToSignIn')} onPress={() => router.replace('/sign-in')} />
    </Screen>
  );
}
