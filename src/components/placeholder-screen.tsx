import { useTranslation } from 'react-i18next';

import { Notice } from '@/components/ui/notice';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';

export interface PlaceholderScreenProps {
  /** Bereichsname, bereits übersetzt (z. B. "Inventar"). */
  section: string;
}

/** Platzhalter für Bereiche, die in späteren Phasen gebaut werden. */
export function PlaceholderScreen({ section }: PlaceholderScreenProps) {
  const { t } = useTranslation();
  return (
    <Screen>
      <Text variant="displayLg">{section}</Text>
      <Notice tone="info" title={t('placeholder.title')} message={t('placeholder.body', { section })} />
    </Screen>
  );
}
