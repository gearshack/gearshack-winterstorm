import type { ProfileChanges } from './queries';

/** Grenzen wie in der Web-App (`profileSchema`). */
export const PROFILE_LIMITS = {
  displayName: { min: 2, max: 50 },
  trailName: { min: 2, max: 30 },
  bio: { max: 500 },
} as const;

export interface ProfileFormValues {
  displayName: string;
  trailName: string;
  bio: string;
}

export type ProfileFormErrors = Partial<{
  displayName: 'tooShort' | 'tooLong';
  trailName: 'tooShort' | 'tooLong';
  bio: 'tooLong';
}>;

export type ParsedProfileForm = { ok: true; changes: Required<Pick<ProfileChanges, 'display_name' | 'trail_name' | 'bio'>> } | { ok: false; errors: ProfileFormErrors };

/** Zeichen im Sinne der Datenbank (ein Emoji zählt als eines). */
const length = (value: string) => Array.from(value).length;

export function profileFormFromProfile(profile: { displayName: string | null; trailName: string | null; bio: string | null } | null | undefined): ProfileFormValues {
  return { displayName: profile?.displayName ?? '', trailName: profile?.trailName ?? '', bio: profile?.bio ?? '' };
}

/** Prüft das Profilformular. Leerer Spitzname und leere Beschreibung werden als "nicht gesetzt" gespeichert. */
export function parseProfileForm(values: ProfileFormValues): ParsedProfileForm {
  const displayName = values.displayName.trim();
  const trailName = values.trailName.trim();
  const bio = values.bio.trim();
  const errors: ProfileFormErrors = {};

  if (length(displayName) < PROFILE_LIMITS.displayName.min) errors.displayName = 'tooShort';
  else if (length(displayName) > PROFILE_LIMITS.displayName.max) errors.displayName = 'tooLong';

  if (trailName !== '') {
    if (length(trailName) < PROFILE_LIMITS.trailName.min) errors.trailName = 'tooShort';
    else if (length(trailName) > PROFILE_LIMITS.trailName.max) errors.trailName = 'tooLong';
  }
  if (length(bio) > PROFILE_LIMITS.bio.max) errors.bio = 'tooLong';

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, changes: { display_name: displayName, trail_name: trailName || null, bio: bio || null } };
}
