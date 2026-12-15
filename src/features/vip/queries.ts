import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/use-user-id';
import { LOADOUT_SELECT, mapLoadoutRow, type Loadout } from '@/features/loadouts/loadout';
import { supabase } from '@/lib/supabase/client';

import { mapVipLoadoutRows, mapVipRows, sanitizeSearch, sourceUrlOf, VIP_COLUMNS, VIP_LIMIT, VIP_LOADOUT_COLUMNS, type Vip, type VipLoadoutSummary } from './vip';

export const vipKeys = {
  all: (userId: string) => ['vip', userId] as const,
  list: (userId: string, search: string) => ['vip', userId, 'list', search] as const,
  detail: (userId: string, slug: string) => ['vip', userId, 'detail', slug] as const,
  loadouts: (vipUserId: string) => ['vip', 'loadouts', vipUserId] as const,
  loadout: (id: string) => ['vip', 'loadout', id] as const,
};

/** Das VIP-Verzeichnis (Tabelle `vip_accounts`, für alle lesbar, solange nicht archiviert): Hervorgehobene zuerst, dann die neuesten. */
export function useVips(search: string) {
  const userId = useUserId();
  const term = sanitizeSearch(search);
  return useQuery({
    queryKey: vipKeys.list(userId, term),
    queryFn: async (): Promise<Vip[]> => {
      let query = supabase.from('vip_accounts').select(VIP_COLUMNS).is('archived_at', null);
      if (term) query = query.or(`name.ilike.%${term}%,bio.ilike.%${term}%`);
      const { data, error } = await query.order('is_featured', { ascending: false }).order('created_at', { ascending: false }).range(0, VIP_LIMIT - 1);
      if (error) throw error;
      return mapVipRows(data);
    },
  });
}

export type VipProfile = Vip & { isFollowing: boolean };

/** Ein VIP-Profil über den Slug, samt der Angabe, ob der Nutzer ihm folgt. Unbekannte Slugs ergeben null. */
export function useVip(slug: string | undefined) {
  const userId = useUserId();
  return useQuery({
    queryKey: vipKeys.detail(userId, slug ?? ''),
    enabled: Boolean(slug),
    queryFn: async (): Promise<VipProfile | null> => {
      const { data, error } = await supabase.from('vip_accounts').select(VIP_COLUMNS).eq('slug', slug as string).is('archived_at', null).limit(1);
      if (error) throw error;
      const vip = mapVipRows(data)[0];
      if (!vip) return null;
      const { data: follow, error: followError } = await supabase.from('vip_follows').select('vip_id').eq('follower_id', userId).eq('vip_id', vip.id).limit(1);
      if (followError) throw followError;
      return { ...vip, isFollowing: (follow?.length ?? 0) > 0 };
    },
  });
}

/** Öffentliche Packlisten eines VIP: Packlisten des Kontos, das den VIP-Eintrag beansprucht hat (Richtlinie `loadouts_vip_public_read`). */
export function useVipLoadouts(vipUserId: string | null | undefined) {
  return useQuery({
    queryKey: vipKeys.loadouts(vipUserId ?? ''),
    enabled: Boolean(vipUserId),
    queryFn: async (): Promise<VipLoadoutSummary[]> => {
      const { data, error } = await supabase.from('loadouts').select(VIP_LOADOUT_COLUMNS).eq('user_id', vipUserId as string).eq('is_vip_loadout', true).order('created_at', { ascending: false }).range(0, 99);
      if (error) throw error;
      return mapVipLoadoutRows(data);
    },
  });
}

export interface VipLoadoutDetail {
  loadout: Loadout;
  sourceUrl: string | null;
}

/**
 * Eine VIP-Packliste mit Einträgen. Die Einträge (`loadout_items`) sind laut Richtlinien nur dem Besitzer lesbar; solange der Server
 * keine Leseregel für VIP-Packlisten hat, kommt die Liste leer zurück und die Packliste erscheint ohne Einträge.
 */
export function useVipLoadout(id: string | undefined) {
  return useQuery({
    queryKey: vipKeys.loadout(id ?? ''),
    enabled: Boolean(id),
    queryFn: async (): Promise<VipLoadoutDetail | null> => {
      const { data, error } = await supabase.from('loadouts').select(`${LOADOUT_SELECT}, source_attribution`).eq('id', id as string).eq('is_vip_loadout', true).limit(1);
      if (error) throw error;
      const row = data?.[0];
      const loadout = mapLoadoutRow(row);
      if (!row || !loadout) return null;
      return { loadout, sourceUrl: sourceUrlOf((row as unknown as { source_attribution?: unknown }).source_attribution) };
    },
  });
}

/** Folgen und Entfolgen (Tabelle `vip_follows`); Profil und Zähler ändern sich sofort und kehren bei einem Fehler zurück. */
export function useToggleVipFollow() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ vip, follow }: { vip: VipProfile; follow: boolean }): Promise<void> => {
      if (follow) {
        const { error } = await supabase.from('vip_follows').insert({ follower_id: userId, vip_id: vip.id });
        // 23505: folgt schon (Primärschlüssel aus Nutzer und VIP), das Ziel ist erreicht.
        if (error && (error as { code?: string }).code !== '23505') throw error;
      } else {
        const { error } = await supabase.from('vip_follows').delete().eq('follower_id', userId).eq('vip_id', vip.id);
        if (error) throw error;
      }
    },
    onMutate: async ({ vip, follow }) => {
      const key = vipKeys.detail(userId, vip.slug);
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<VipProfile | null>(key);
      client.setQueryData<VipProfile | null>(key, (current) => (current ? { ...current, isFollowing: follow, followerCount: Math.max(0, current.followerCount + (follow === current.isFollowing ? 0 : follow ? 1 : -1)) } : current));
      return { key, previous };
    },
    onError: (_error, _variables, context) => {
      if (context) client.setQueryData(context.key, context.previous);
    },
    onSettled: (_data, _error, { vip }) => {
      void client.invalidateQueries({ queryKey: vipKeys.detail(userId, vip.slug) });
    },
  });
}
