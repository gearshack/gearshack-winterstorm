import { parseDateOnly, toDateOnly } from '@/lib/format';

import { SEASONS, type Loadout, type LoadoutInput, type Season } from './loadout';

export const LOADOUT_NAME_MAX_LENGTH = 120;
export const LOADOUT_DESCRIPTION_MAX_LENGTH = 2000;

/** Eingabewerte des Formulars. */
export interface LoadoutFormValues {
  name: string;
  description: string;
  /** "YYYY-MM-DD" oder null. */
  tripDate: string | null;
  activityTypes: string[];
  seasons: Season[];
}

/** Schlüssel für Fehlertexte (`loadouts.form.errors.<code>`). */
export type LoadoutFormErrorCode = 'nameRequired' | 'nameTooLong' | 'descriptionTooLong';

export type LoadoutFormErrors = Partial<Record<'name' | 'description', LoadoutFormErrorCode>>;

/** Nur echte Kalenderdaten: "2026-13-45" würde sonst in den Folgemonat rutschen. */
function validDateOnly(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return toDateOnly(parseDateOnly(value)) === value ? value : null;
}

export function emptyLoadoutForm(): LoadoutFormValues {
  return { name: '', description: '', tripDate: null, activityTypes: [], seasons: [] };
}

export function loadoutFormFromLoadout(loadout: Loadout): LoadoutFormValues {
  return {
    name: loadout.name,
    description: loadout.description ?? '',
    tripDate: loadout.tripDate,
    activityTypes: [...loadout.activityTypes],
    seasons: [...loadout.seasons],
  };
}

export type ParsedLoadoutForm = { ok: true; input: LoadoutInput } | { ok: false; errors: LoadoutFormErrors };

export function parseLoadoutForm(values: LoadoutFormValues): ParsedLoadoutForm {
  const errors: LoadoutFormErrors = {};
  const name = values.name.trim();
  const description = values.description.trim();

  if (name === '') errors.name = 'nameRequired';
  else if (name.length > LOADOUT_NAME_MAX_LENGTH) errors.name = 'nameTooLong';
  if (description.length > LOADOUT_DESCRIPTION_MAX_LENGTH) errors.description = 'descriptionTooLong';
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    input: {
      name,
      description: description === '' ? null : description,
      tripDate: validDateOnly(values.tripDate),
      activityTypes: [...new Set(values.activityTypes)],
      // Reihenfolge der Jahreszeiten wie im Jahr, unabhängig von der Tippreihenfolge.
      seasons: SEASONS.filter((season) => values.seasons.includes(season)),
    },
  };
}
