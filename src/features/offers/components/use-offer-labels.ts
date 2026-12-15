import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { effectiveStatus, offerExpiry, type Offer, type OfferStatus } from '../offers';

/** Texte zu Zustand und Restzeit eines Angebots, aus den Übersetzungen. */
export function useOfferLabels() {
  const { t } = useTranslation();
  const status = useCallback((value: OfferStatus) => t(`offers.status.${value}`), [t]);
  /** Restzeit ("noch 3 T.", "noch 5 Std.", "Endet bald") oder "Abgelaufen". */
  const expiry = useCallback(
    (expiresAt: string) => {
      const parts = offerExpiry(expiresAt);
      if (parts.unit === 'expired') return t('offers.expiry.expired');
      if (parts.unit === 'soon') return t('offers.expiry.soon');
      return t(`offers.expiry.${parts.unit}`, { amount: parts.amount });
    },
    [t],
  );
  /** Zustand mit Prüfung der Frist: ein offenes Angebot nach Fristende heißt "Abgelaufen". */
  const statusOf = useCallback((offer: Pick<Offer, 'status' | 'expiresAt'>) => effectiveStatus(offer), []);
  return { status, expiry, statusOf };
}
