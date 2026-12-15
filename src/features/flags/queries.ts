import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useUserId } from '@/features/auth/use-user-id';
import { supabase } from '@/lib/supabase/client';

import { evaluateFlags, FEATURE_FLAG_COLUMNS, FLAG_USER_COLUMNS, mapFlagRows, mapFlagUser, type FeatureFlag, type FlagUser } from './flags';

export const flagKeys = {
  all: (userId: string) => ['feature-flags', userId] as const,
};

interface FlagData {
  flags: FeatureFlag[];
  overrides: [string, boolean][];
  user: FlagUser | null;
}

export async function fetchFlagData(userId: string): Promise<FlagData> {
  const [flagResult, userResult, overrideResult] = await Promise.all([
    supabase.from('feature_flags').select(FEATURE_FLAG_COLUMNS),
    supabase.from('profiles').select(FLAG_USER_COLUMNS).eq('id', userId).maybeSingle(),
    supabase.from('feature_flag_overrides').select('feature_key, is_enabled').eq('user_id', userId),
  ]);
  if (flagResult.error) throw flagResult.error;
  if (userResult.error) throw userResult.error;

  // Überschreibungen darf nach den Regeln der Datenbank nur ein Admin lesen; für alle anderen ist die Liste leer
  // (oder die Abfrage scheitert). Beides heißt: keine Überschreibung, nicht: Fehler.
  const overrides = overrideResult.error
    ? []
    : ((overrideResult.data ?? []) as { feature_key?: unknown; is_enabled?: unknown }[]).flatMap((row): [string, boolean][] =>
        typeof row.feature_key === 'string' && typeof row.is_enabled === 'boolean' ? [[row.feature_key, row.is_enabled]] : [],
      );

  return { flags: mapFlagRows(flagResult.data ?? []), overrides, user: mapFlagUser(userResult.data) };
}

/** Auswertung der Feature-Schalter des Webs für den angemeldeten Nutzer. */
export function useFeatureFlags() {
  const userId = useUserId();
  const query = useQuery({ queryKey: flagKeys.all(userId), queryFn: () => fetchFlagData(userId), staleTime: 60_000 });
  const { data } = query;
  const evaluated = useMemo(() => (data ? evaluateFlags(data.flags, new Map(data.overrides), data.user) : {}), [data]);
  return { flags: evaluated, isLoading: query.isLoading, isError: query.isError };
}

/**
 * Ist dieser Bereich für den Nutzer freigeschaltet? Solange die Schalter laden oder nicht geladen werden konnten,
 * gilt er als aus (wie im Web). `isLoading` erlaubt, bis zur Antwort einen Platzhalter zu zeigen.
 * Bei mehreren Schaltern genügt einer (z. B. der Community-Tab, wenn Community oder Nachrichten offen sind).
 */
export function useFeatureFlag(key: string | readonly string[]): { enabled: boolean; isLoading: boolean } {
  const { flags, isLoading } = useFeatureFlags();
  const keys = typeof key === 'string' ? [key] : key;
  return { enabled: keys.some((k) => flags[k] === true), isLoading };
}
