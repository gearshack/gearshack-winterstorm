import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { formatDate, relativeTime } from '@/lib/format';

/** Zeitangabe für Beiträge und Antworten: "gerade eben", "5 Min.", "3 Std.", "2 T.", danach das Datum. */
export function useRelativeTime(): (value: string) => string {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  return useCallback(
    (value) => {
      const parts = relativeTime(value);
      if (!parts) return '';
      if (parts.unit === 'now') return t('community.time.now');
      if (parts.unit === 'date') return formatDate(value, locale);
      return t(`community.time.${parts.unit}`, { amount: parts.amount });
    },
    [t, locale],
  );
}
