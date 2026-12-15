import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useActivityLabel } from '@/features/loadouts/labels';
import { SEASONS, type Season } from '@/features/loadouts/loadout';

/** Aktivitäten und Jahreszeiten einer VIP-Packliste als Anzeigetexte (unbekannte Jahreszeiten fallen weg). */
export function useVipTags(): (source: { activityTypes: readonly string[]; seasons: readonly string[] }) => string[] {
  const { t } = useTranslation();
  const activityLabel = useActivityLabel();
  return useCallback(
    (source) => [
      ...source.activityTypes.map(activityLabel),
      ...source.seasons.filter((season): season is Season => (SEASONS as readonly string[]).includes(season)).map((season) => t(`loadouts.seasons.${season}`)),
    ],
    [t, activityLabel],
  );
}
