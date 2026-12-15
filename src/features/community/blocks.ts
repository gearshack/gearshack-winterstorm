import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useUserId } from '@/features/auth/use-user-id';
import { supabase } from '@/lib/supabase/client';

export const blockKeys = {
  all: (userId: string) => ['blocks', userId] as const,
};

/**
 * Nutzer, die der angemeldete Nutzer blockiert hat (Tabelle `user_blocks`, gleiche Liste wie im Web-Nachrichtenbereich).
 * Ihre Beiträge und Antworten blendet die App aus. Apple verlangt für nutzererzeugte Inhalte neben dem Melden auch das Blockieren.
 */
export function useBlockedUserIds(): { blocked: ReadonlySet<string>; isLoading: boolean } {
  const userId = useUserId();
  const { data, isLoading } = useQuery({
    queryKey: blockKeys.all(userId),
    queryFn: async (): Promise<string[]> => {
      const { data: rows, error } = await supabase.from('user_blocks').select('blocked_id').eq('user_id', userId).range(0, 999);
      if (error) throw error;
      return (rows ?? []).flatMap((row) => (typeof row.blocked_id === 'string' ? [row.blocked_id] : []));
    },
    staleTime: 60_000,
  });
  const blocked = useMemo(() => new Set(data ?? []), [data]);
  return { blocked, isLoading };
}

/** Blockiert einen Nutzer. War er schon blockiert (Fehlercode 23505), gilt das als erledigt. */
export function useBlockUser() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (blockedId: string): Promise<void> => {
      const { error } = await supabase.from('user_blocks').insert({ user_id: userId, blocked_id: blockedId });
      if (error && (error as { code?: string }).code !== '23505') throw error;
    },
    onSuccess: (_void, blockedId) => {
      // Sofort ausblenden, ohne auf das Neuladen zu warten.
      client.setQueryData<string[]>(blockKeys.all(userId), (current) => [...new Set([...(current ?? []), blockedId])]);
      void client.invalidateQueries({ queryKey: blockKeys.all(userId) });
    },
  });
}

export interface BlockedUser {
  id: string;
  name: string | null;
  avatar: string | null;
}

/** Die Blockierten mit Namen und Bild, für die Verwaltung in den Einstellungen. */
export function useBlockedUsers() {
  const userId = useUserId();
  return useQuery({
    queryKey: [...blockKeys.all(userId), 'profiles'] as const,
    queryFn: async (): Promise<BlockedUser[]> => {
      const { data: rows, error } = await supabase.from('user_blocks').select('blocked_id, created_at').eq('user_id', userId).order('created_at', { ascending: false }).range(0, 999);
      if (error) throw error;
      const ids = (rows ?? []).flatMap((row) => (typeof row.blocked_id === 'string' ? [row.blocked_id] : []));
      if (ids.length === 0) return [];

      // Gelöschte Profile fehlen in der Ansicht: Sie bleiben ohne Namen in der Liste, damit man die Sperre noch aufheben kann.
      const { data: profiles, error: profileError } = await supabase.from('v_profiles_public').select('id, display_name, avatar_url').in('id', ids);
      if (profileError) throw profileError;
      const byId = new Map((profiles ?? []).map((profile) => [profile.id as string, profile]));
      return ids.map((id) => {
        const profile = byId.get(id);
        return { id, name: (profile?.display_name as string | null | undefined) ?? null, avatar: (profile?.avatar_url as string | null | undefined) ?? null };
      });
    },
  });
}

/** Hebt die Sperre eines Nutzers auf. */
export function useUnblockUser() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (blockedId: string): Promise<void> => {
      const { error } = await supabase.from('user_blocks').delete().eq('user_id', userId).eq('blocked_id', blockedId);
      if (error) throw error;
    },
    onSuccess: (_void, blockedId) => {
      client.setQueryData<string[]>(blockKeys.all(userId), (current) => (current ?? []).filter((id) => id !== blockedId));
      client.setQueryData<BlockedUser[]>([...blockKeys.all(userId), 'profiles'], (current) => (current ?? []).filter((user) => user.id !== blockedId));
      void client.invalidateQueries({ queryKey: blockKeys.all(userId) });
    },
  });
}
