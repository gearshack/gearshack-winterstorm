import { useTranslation } from 'react-i18next';

import { requestPasswordReset } from '@/features/auth/actions';
import { EmailRequestScreen } from '@/features/auth/components/email-request-screen';

export default function ForgotPasswordScreen() {
  const { t, i18n } = useTranslation();

  return (
    <EmailRequestScreen
      title={t('auth.passwordReset.title')}
      description={t('auth.passwordReset.description')}
      submitLabel={t('auth.passwordReset.sendResetLink')}
      successTitle={t('auth.passwordReset.checkEmail')}
      successMessage={t('auth.passwordReset.instructions')}
      successHint={t('auth.passwordReset.webNotice')}
      action={(email) => requestPasswordReset(email, i18n.language)}
    />
  );
}
