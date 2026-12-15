import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { useUserId } from '@/features/auth/use-user-id';
import { supabase } from '@/lib/supabase/client';
import { isWeightDisplayUnit, type WeightDisplayUnit } from '@/lib/units';

const profileSchema = z.object({
  id: z.string(),
  display_name: z.string().nullish(),
  avatar_url: z.string().nullish(),
  cf_avatar_id: z.string().nullish(),
  preferred_weight_unit: z.string().nullish(),
  preferred_currency: z.string().nullish(),
  subscription_tier: z.string().nullish(),
  subscription_status: z.string().nullish(),
  trial_ends_at: z.string().nullish(),
  account_type: z.string().nullish(),
  trail_name: z.string().nullish(),
  bio: z.string().nullish(),
  account_status: z.string().nullish(),
  deleted_at: z.string().nullish(),
});

export interface Profile {
  id: string;
  displayName: string | null;
  avatarUrl: string | null;
  avatarCfId: string | null;
  weightUnit: WeightDisplayUnit;
  currency: string;
  subscriptionTier: string;
  subscriptionStatus: string;
  /** Ende der Testphase (ISO), sonst null. */
  trialEndsAt: string | null;
  accountType: string;
  trailName: string | null;
  bio: string | null;
  /** `active`, `deleted` (zur Löschung vorgemerkt), `suspended` oder `banned`. */
  accountStatus: string;
  /** Zeitpunkt, zu dem die Löschung vorgemerkt wurde; sonst null. */
  deletedAt: string | null;
}

export const profileKeys = {
  detail: (userId: string) => ['profile', userId] as const,
};

export function mapProfileRow(row: unknown): Profile | null {
  const parsed = profileSchema.safeParse(row);
  if (!parsed.success) return null;
  const p = parsed.data;
  return {
    id: p.id,
    displayName: p.display_name ?? null,
    avatarUrl: p.avatar_url ?? null,
    avatarCfId: p.cf_avatar_id ?? null,
    weightUnit: isWeightDisplayUnit(p.preferred_weight_unit) ? p.preferred_weight_unit : 'g',
    currency: p.preferred_currency?.trim() || 'EUR',
    subscriptionTier: p.subscription_tier ?? 'free',
    subscriptionStatus: p.subscription_status ?? 'free',
    trialEndsAt: p.trial_ends_at ?? null,
    accountType: p.account_type ?? 'standard',
    trailName: p.trail_name ?? null,
    bio: p.bio ?? null,
    accountStatus: p.account_status ?? 'active',
    deletedAt: p.deleted_at ?? null,
  };
}

export const PROFILE_COLUMNS =
  'id, display_name, avatar_url, cf_avatar_id, preferred_weight_unit, preferred_currency, subscription_tier, subscription_status, trial_ends_at, account_type, trail_name, bio, account_status, deleted_at';

/** Eigenes Profil. Liefert bei Fehlern Standardwerte statt zu blockieren (Einheiten sind nur Anzeige). */
export function useProfile() {
  const userId = useUserId();
  return useQuery({
    queryKey: profileKeys.detail(userId),
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle();
      if (error) throw error;
      return mapProfileRow(data);
    },
    staleTime: 5 * 60_000,
  });
}

/** Bevorzugte Gewichtseinheit und Währung des Nutzers, mit Standardwerten bis das Profil geladen ist. */
export function usePreferences(): { weightUnit: WeightDisplayUnit; currency: string } {
  const { data } = useProfile();
  return { weightUnit: data?.weightUnit ?? 'g', currency: data?.currency ?? 'EUR' };
}

/** Felder des eigenen Profils, die die App ändern darf (Spaltennamen der Datenbank). */
export interface ProfileChanges {
  display_name?: string;
  trail_name?: string | null;
  bio?: string | null;
  preferred_weight_unit?: WeightDisplayUnit;
  preferred_currency?: string;
}

/** Wendet Änderungen (Spaltennamen der Datenbank) auf das zwischengespeicherte Profil an, damit die Anzeige sofort stimmt. */
export function applyProfileChanges(profile: Profile, changes: ProfileChanges): Profile {
  return {
    ...profile,
    displayName: changes.display_name ?? profile.displayName,
    trailName: changes.trail_name !== undefined ? changes.trail_name : profile.trailName,
    bio: changes.bio !== undefined ? changes.bio : profile.bio,
    weightUnit: changes.preferred_weight_unit ?? profile.weightUnit,
    currency: changes.preferred_currency ?? profile.currency,
  };
}

/**
 * Ändert das eigene Profil. Die Anzeige folgt sofort; scheitert das Speichern, kehrt sie zum alten Stand zurück.
 * Die Schreibrechte regelt die RLS-Richtlinie der Tabelle.
 */
export function useUpdateProfile() {
  const userId = useUserId();
  const client = useQueryClient();
  const key = profileKeys.detail(userId);
  return useMutation({
    mutationFn: async (changes: ProfileChanges): Promise<void> => {
      const { error } = await supabase.from('profiles').update(changes).eq('id', userId);
      if (error) throw error;
    },
    onMutate: async (changes) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<Profile | null>(key);
      if (previous) client.setQueryData<Profile | null>(key, applyProfileChanges(previous, changes));
      return { previous };
    },
    onError: (_error, _changes, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
    },
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}
