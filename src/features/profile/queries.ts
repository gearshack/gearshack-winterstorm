import { useQuery } from '@tanstack/react-query';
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
  account_type: z.string().nullish(),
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
  accountType: string;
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
    accountType: p.account_type ?? 'standard',
  };
}

const PROFILE_COLUMNS =
  'id, display_name, avatar_url, cf_avatar_id, preferred_weight_unit, preferred_currency, subscription_tier, subscription_status, account_type';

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
