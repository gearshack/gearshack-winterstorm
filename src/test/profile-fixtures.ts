import type { Profile } from '@/features/profile/queries';

/** Eigenes Profil, wie es die App nach dem Einlesen kennt. */
export function profile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'me',
    displayName: 'Jyn Berg',
    avatarUrl: null,
    avatarCfId: null,
    weightUnit: 'g',
    currency: 'EUR',
    subscriptionTier: 'free',
    subscriptionStatus: 'free',
    trialEndsAt: null,
    accountType: 'standard',
    trailName: null,
    bio: null,
    accountStatus: 'active',
    deletedAt: null,
    ...overrides,
  };
}
