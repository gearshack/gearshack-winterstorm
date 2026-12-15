import { useSession } from './session-provider';

/** ID des angemeldeten Nutzers. Wirft, wenn kein Nutzer angemeldet ist (nur in geschützten Screens nutzen). */
export function useUserId(): string {
  const { session } = useSession();
  if (!session) throw new Error('useUserId requires a signed-in user');
  return session.user.id;
}
