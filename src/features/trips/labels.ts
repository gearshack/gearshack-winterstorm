import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { formatDate } from '@/lib/format';

import type { Trip } from './trip';

/** Zeitraum einer Tour als Text: "12. Aug. 2026 – 15. Aug. 2026" oder bei einem Tag nur das Datum. */
export function useTripDates(): (trip: Pick<Trip, 'startDate' | 'endDate'>) => string {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  return useCallback(
    (trip) =>
      trip.endDate && trip.endDate !== trip.startDate
        ? t('trips.dateRange', { start: formatDate(trip.startDate, locale), end: formatDate(trip.endDate, locale) })
        : formatDate(trip.startDate, locale),
    [t, locale],
  );
}
