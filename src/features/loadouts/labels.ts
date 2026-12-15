import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { fallbackActivityName, isKnownActivitySlug } from './activities';
import type { Loadout } from './loadout';
import { useActivityTypes } from './queries';

/** Übersetzt Aktivitäts-Slugs: bekannte aus den App-Texten, neue aus dem Namen in der Datenbank. */
export function useActivityLabel(): (slug: string) => string {
  const { t, i18n } = useTranslation();
  const { data } = useActivityTypes();
  const types = data;
  const locale = i18n.language;
  return useCallback(
    (slug: string) => (isKnownActivitySlug(slug) ? t(`loadouts.activities.${slug}`) : fallbackActivityName(slug, types ?? [], locale)),
    [t, types, locale],
  );
}

/** Aktivitäten und Jahreszeiten einer Packliste als Anzeigetexte. */
export function useLoadoutTags(): (loadout: Loadout) => string[] {
  const { t } = useTranslation();
  const activityLabel = useActivityLabel();
  return useCallback(
    (loadout: Loadout) => [
      ...loadout.activityTypes.map(activityLabel),
      ...loadout.seasons.map((season) => t(`loadouts.seasons.${season}`)),
    ],
    [t, activityLabel],
  );
}
