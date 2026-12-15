import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/use-user-id';
import { supabase } from '@/lib/supabase/client';

import { profileKeys } from './queries';

/** Frist, in der eine vorgemerkte Löschung zurückgenommen werden kann (wie im Web). */
export const DELETION_GRACE_DAYS = 30;

/**
 * Tag, an dem die Löschung wirksam wird: `deletedAt` plus 30 Tage, auf Mitternacht UTC gerundet (wie in `/api/account/delete`).
 * Null bei fehlendem oder unlesbarem Zeitpunkt.
 */
export function deletionDate(deletedAt: string | null | undefined): Date | null {
  if (!deletedAt) return null;
  const start = new Date(deletedAt);
  if (Number.isNaN(start.getTime())) return null;
  return new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + DELETION_GRACE_DAYS));
}

/** Kann das Konto noch wiederhergestellt werden? Nach der Frist hat der Server es (oder bald) gelöscht. */
export function canRestoreAccount(deletedAt: string | null | undefined, now: Date = new Date()): boolean {
  const limit = new Date(new Date(deletedAt ?? NaN).getTime() + DELETION_GRACE_DAYS * 24 * 60 * 60 * 1000);
  return !Number.isNaN(limit.getTime()) && now.getTime() <= limit.getTime();
}

export type AccountErrorKind = 'sanctioned' | 'expired';

/** Das Konto darf nicht gelöscht oder wiederhergestellt werden (gesperrt) oder die Frist ist vorbei. */
export class AccountError extends Error {
  constructor(public readonly kind: AccountErrorKind) {
    super(kind);
    this.name = 'AccountError';
  }
}

/**
 * Merkt das eigene Konto zur Löschung vor (Status `deleted`, 30 Tage Frist), genau wie die Web-App. Die Datenbank erlaubt das
 * ausdrücklich als Selbstbedienung (Trigger `trg_protect_profiles_status`); bei gesperrten Konten setzt sie die Änderung still
 * zurück. Deshalb wird der Status nach dem Schreiben gelesen, statt einen Erfolg anzunehmen. Danach wird abgemeldet.
 */
export function useDeleteAccount() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<void> => {
      const { data, error } = await supabase
        .from('profiles')
        .update({ account_status: 'deleted', deleted_at: new Date().toISOString() })
        .eq('id', userId)
        .select('account_status')
        .single();
      if (error) throw error;
      if ((data as { account_status?: string } | null)?.account_status !== 'deleted') throw new AccountError('sanctioned');
      // Das Abmelden schaltet den Session-Guard im Root-Layout auf die Anmeldung zurück.
      await supabase.auth.signOut();
      client.clear();
    },
  });
}

/** Nimmt die vorgemerkte Löschung innerhalb der Frist zurück. */
export function useRestoreAccount() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (deletedAt: string | null): Promise<void> => {
      if (!canRestoreAccount(deletedAt)) throw new AccountError('expired');
      const { data, error } = await supabase.from('profiles').update({ account_status: 'active', deleted_at: null }).eq('id', userId).select('account_status').single();
      if (error) throw error;
      if ((data as { account_status?: string } | null)?.account_status !== 'active') throw new AccountError('sanctioned');
    },
    onSuccess: () => client.invalidateQueries({ queryKey: profileKeys.detail(userId) }),
  });
}
