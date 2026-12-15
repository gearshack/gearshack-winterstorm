import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/components/placeholder-screen';

export default function InventoryScreen() {
  const { t } = useTranslation();
  return <PlaceholderScreen section={t('nav.inventory')} />;
}
