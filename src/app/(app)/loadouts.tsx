import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/components/placeholder-screen';

export default function LoadoutsScreen() {
  const { t } = useTranslation();
  return <PlaceholderScreen section={t('nav.loadouts')} />;
}
