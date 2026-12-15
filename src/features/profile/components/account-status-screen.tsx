import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { signOut } from '@/features/auth/actions';
import { formatDate } from '@/lib/format';
import { spacing } from '@/theme/tokens';

import { AccountError, canRestoreAccount, deletionDate, useRestoreAccount } from '../account';

/** Kontostatus, bei dem die App den Inhalt nicht zeigt. */
export type BlockedAccountStatus = 'deleted' | 'suspended' | 'banned';

export function isBlockedAccountStatus(status: string): status is BlockedAccountStatus {
  return status === 'deleted' || status === 'suspended' || status === 'banned';
}

/** Adresse für Rückfragen zu gesperrten Konten. */
const SUPPORT_EMAIL = 'info@gearshack.app';

export interface AccountStatusScreenProps {
  status: BlockedAccountStatus;
  deletedAt: string | null;
}

/**
 * Ersatz für die App, solange das Konto zur Löschung vorgemerkt oder gesperrt ist. Eine vorgemerkte Löschung lässt sich
 * innerhalb der Frist zurücknehmen (wie im Web); bei einem gesperrten Konto bleibt nur das Abmelden.
 */
export function AccountStatusScreen({ status, deletedAt }: AccountStatusScreenProps) {
  const { t, i18n } = useTranslation();
  const restore = useRestoreAccount();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      setError(t('settings.signOutError'));
    } finally {
      setSigningOut(false);
    }
  }

  const signOutButton = <Button testID="account-sign-out" variant="secondary" title={t('nav.signOut')} loading={signingOut} onPress={() => void handleSignOut()} />;

  if (status !== 'deleted') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: spacing.md, gap: spacing.md }}>
        <EmptyState icon="warning" title={t('settings.suspended.title')} message={t('settings.suspended.message', { email: SUPPORT_EMAIL })} />
        {error ? <Notice tone="error" message={error} /> : null}
        {signOutButton}
      </View>
    );
  }

  const restorable = canRestoreAccount(deletedAt);
  const date = deletionDate(deletedAt);

  function run() {
    setError(null);
    restore.mutate(deletedAt, {
      onError: (failure) => setError(failure instanceof AccountError && failure.kind === 'expired' ? t('settings.deleted.expired') : t('settings.deleted.restoreFailed')),
    });
  }

  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: spacing.md, gap: spacing.md }}>
      <EmptyState
        icon="delete"
        title={t('settings.deleted.title')}
        message={restorable && date ? t('settings.deleted.message', { date: formatDate(date, i18n.language) }) : t('settings.deleted.expired')}
      />
      {error ? <Notice tone="error" message={error} /> : null}
      {restorable ? <Button testID="restore-account" title={t('settings.deleted.restore')} loading={restore.isPending} onPress={run} /> : null}
      {signOutButton}
    </View>
  );
}
