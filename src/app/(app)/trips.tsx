import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/components/placeholder-screen';

export default function TripsScreen() {
  const { t } = useTranslation();
  return <PlaceholderScreen section={t('nav.trips')} />;
}
