import { useTranslation } from 'react-i18next';

import { sendMagicLink } from '@/features/auth/actions';
import { EmailRequestScreen } from '@/features/auth/components/email-request-screen';

export default function MagicLinkScreen() {
  const { t } = useTranslation();

  return (
    <EmailRequestScreen
      title={t('auth.magicLink.title')}
      description={t('auth.magicLink.description')}
      submitLabel={t('auth.magicLink.send')}
      successTitle={t('auth.magicLink.checkEmail')}
      successMessage={t('auth.magicLink.instructions')}
      action={sendMagicLink}
    />
  );
}
