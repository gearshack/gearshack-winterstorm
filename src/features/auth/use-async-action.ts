import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { mapAuthError, type AuthErrorKey } from './errors';

/**
 * Führt eine Auth-Aktion aus und verwaltet Ladezustand und übersetzte Fehlermeldung.
 * Gibt das Ergebnis der Aktion zurück, bei Fehler `undefined`.
 */
export function useAsyncAction(fallback: AuthErrorKey = 'auth.errors.signInFailed') {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
      setBusy(true);
      setError(null);
      try {
        return await action();
      } catch (caught) {
        setError(t(mapAuthError(caught, fallback)));
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [t, fallback],
  );

  const clearError = useCallback(() => setError(null), []);

  return { busy, error, run, clearError };
}
