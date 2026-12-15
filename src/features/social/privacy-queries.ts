import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/use-user-id';
import { supabase } from '@/lib/supabase/client';

import { applyPrivacyChanges, mapPrivacyRow, PRIVACY_COLUMNS, type PrivacyChanges, type PrivacySettings } from './privacy';

export const privacyKeys = {
  detail: (userId: string) => ['privacy', userId] as const,
};

/** Privatsphäre-Einstellungen des eigenen Profils (wirken auch im Web). */
export function usePrivacySettings() {
  const userId = useUserId();
  return useQuery({
    queryKey: privacyKeys.detail(userId),
    queryFn: async (): Promise<PrivacySettings | null> => {
      const { data, error } = await supabase.from('profiles').select(PRIVACY_COLUMNS).eq('id', userId).maybeSingle();
      if (error) throw error;
      return mapPrivacyRow(data);
    },
  });
}

/** Speichert eine Änderung; die Anzeige folgt sofort und kehrt bei einem Fehler zum alten Stand zurück. */
export function useUpdatePrivacy() {
  const userId = useUserId();
  const client = useQueryClient();
  const key = privacyKeys.detail(userId);
  return useMutation({
    mutationFn: async (changes: PrivacyChanges): Promise<void> => {
      const { error } = await supabase.from('profiles').update(changes).eq('id', userId);
      if (error) throw error;
    },
    onMutate: async (changes) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<PrivacySettings | null>(key);
      if (previous) client.setQueryData<PrivacySettings | null>(key, applyPrivacyChanges(previous, changes));
      return { previous };
    },
    onError: (_error, _changes, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
    },
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}
