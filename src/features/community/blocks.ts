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
