import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Thumbnail } from '@/components/ui/thumbnail';
import { formatPrice } from '@/lib/format';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { merchantLabel, type Offer } from '../offers';
import { useOfferLabels } from './use-offer-labels';

/** Währung der Händlerangebote: das Web zeigt sie fest in Euro (die Tabelle hat keine Währungsspalte). */
export const OFFER_CURRENCY = 'EUR';

export interface OfferRowProps {
  offer: Offer;
  onPress: (offer: Offer) => void;
}

/** Eine Zeile der Angebotsliste: Bild, Händler, Artikel, Preis mit Rabatt, Zustand und Restzeit. */
export const OfferRow = memo(function OfferRow({ offer, onPress }: OfferRowProps) {
  const { t, i18n } = useTranslation();
  const palette = usePalette();
  const labels = useOfferLabels();
  const status = labels.statusOf(offer);
  const merchant = merchantLabel(offer.merchantName, t('offers.unknownMerchant'));
  const product = offer.productName ?? t('offers.unknownProduct');
  const price = formatPrice(offer.offerPrice, OFFER_CURRENCY, i18n.language);
  const open = status === 'pending' || status === 'viewed';
  const expiry = open ? labels.expiry(offer.expiresAt) : null;

  return (
    <Pressable
      testID={`offer-${offer.id}`}
      accessibilityRole="button"
      accessibilityLabel={[merchant, product, price, offer.discountPercent > 0 ? t('offers.discount', { amount: offer.discountPercent }) : null, labels.status(status), expiry].filter(Boolean).join(', ')}
      accessibilityHint={t('offers.rowHint')}
      onPress={() => onPress(offer)}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? palette.surfaceMuted : palette.surface, borderColor: palette.border, opacity: open || status === 'accepted' ? 1 : 0.7 }]}>
      <Thumbnail uri={offer.productImage} size={64} fallbackIcon="offer" />
      <View style={styles.text}>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {merchant}
        </Text>
        <Text variant="subheading" numberOfLines={2}>
          {product}
        </Text>
        <View style={styles.priceLine}>
          <Text variant="body" style={{ color: palette.primary }}>
            {price}
          </Text>
          {offer.discountPercent > 0 ? <Badge label={t('offers.discount', { amount: offer.discountPercent })} tone="accent" /> : null}
        </View>
        <View style={styles.statusLine}>
          <Badge label={labels.status(status)} tone={status === 'pending' || status === 'accepted' ? 'primary' : 'neutral'} />
          {expiry ? (
            <Text variant="caption" tone="muted">
              {expiry}
            </Text>
          ) : null}
        </View>
      </View>
      <Icon name="chevron" size={14} color={palette.textMuted} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, paddingLeft: spacing.sm, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, minHeight: 88 },
  text: { flex: 1, gap: spacing.xxs },
  priceLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
