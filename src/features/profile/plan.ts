import type { Profile } from './queries';

export type Plan = 'free' | 'trial' | 'trailblazer';

/**
 * Tarif des Nutzers nur zur Anzeige, nach derselben Regel wie `isTrailblazer` im Web (und in `src/features/flags`):
 * Status `active` ist Trailblazer, Status `trial` zählt nur bis zum Ende der Testphase. Alles andere gilt als kostenlos.
 * Die App verkauft und bewirbt kein Abo; gebucht wird (noch) im Web, die App zeigt nur den Stand.
 */
export function planOf(profile: Pick<Profile, 'subscriptionStatus' | 'trialEndsAt'>, now: Date = new Date()): Plan {
  if (profile.subscriptionStatus === 'active') return 'trailblazer';
  if (profile.subscriptionStatus === 'trial' && profile.trialEndsAt && new Date(profile.trialEndsAt) > now) return 'trial';
  return 'free';
}
