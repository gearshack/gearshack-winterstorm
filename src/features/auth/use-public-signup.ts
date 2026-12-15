import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase/client';

/**
 * Liest das Feature-Flag `public_signup` (Tabelle feature_flags, für alle lesbar).
 * Solange es aus ist, bleibt die Selbstregistrierung gesperrt und neue Nutzer
 * landen auf der Warteliste, wie in der Web-App.
 *
 * Fail-closed wie im Server-Callback der Web-App: Bei Lesefehler oder fehlender
 * Zeile gilt Registrierung als gesperrt.
 */
export async function fetchPublicSignupEnabled(): Promise<boolean> {
  const { data, error } = await supabase
    .from('feature_flags')
    .select('is_enabled')
    .eq('feature_key', 'public_signup')
    .maybeSingle();

  if (error) return false;
  return data?.is_enabled === true;
}

export function usePublicSignupEnabled() {
  const query = useQuery({
    queryKey: ['feature-flag', 'public_signup'],
    queryFn: fetchPublicSignupEnabled,
    staleTime: 60_000,
  });
  return { enabled: query.data === true, isLoading: query.isLoading };
}
