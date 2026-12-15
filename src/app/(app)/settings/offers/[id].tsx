import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { Thumbnail } from '@/components/ui/thumbnail';
import { Avatar } from '@/features/community/components/avatar';
import { OFFER_CURRENCY } from '@/features/offers/components/offer-row';
import { useOfferLabels } from '@/features/offers/components/use-offer-labels';
import { isRespondable, merchantLabel, OFFER_REPORT_REASONS, type Offer } from '@/features/offers/offers';
import { OfferError, useBlockMerchant, useMarkOfferViewed, useMerchantLocation, useOffer, useReportOffer, useRespondToOffer } from '@/features/offers/queries';
import { showActionSheet } from '@/lib/action-sheet';
import { formatDate, formatPrice } from '@/lib/format';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

/** Ein Angebot: Artikel, Preis und Rabatt, Nachricht und Standort des Händlers; annehmen, ablehnen, melden, Händler blockieren. */
export default function OfferDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const query = useOffer(id);
  const offer = query.data ?? null;
  const { mutate: markViewed } = useMarkOfferViewed();
  const viewedFor = useRef<string | null>(null);

  // Beim Öffnen gilt ein neues Angebot als angesehen (einmal je Angebot).
  useEffect(() => {
    if (offer && offer.status === 'pending' && isRespondable(offer) && viewedFor.current !== offer.id) {
      viewedFor.current = offer.id;
      markViewed(offer.id);
    }
  }, [offer, markViewed]);

  if (query.isLoading) {
    return (
      <>
        <Stack.Screen options={{ title: t('offers.detail.title') }} />
        <LoadingGroup style={styles.skeletons}>
          <Skeleton height={160} />
          <Skeleton height={28} width="70%" />
          <Skeleton height={64} />
        </LoadingGroup>
      </>
    );
  }
  if (query.isError || !offer) {
    return (
      <>
        <Stack.Screen options={{ title: t('offers.detail.title') }} />
        <EmptyState
          icon="warning"
          title={query.isError ? t('offers.error.title') : t('offers.detail.notFound.title')}
          message={query.isError ? t('offers.error.message') : t('offers.detail.notFound.message')}
          actionLabel={query.isError ? t('common.retry') : t('common.back')}
          onAction={query.isError ? () => void query.refetch() : () => router.back()}
        />
      </>
    );
  }

  return <OfferDetail offer={offer} />;
}

function OfferDetail({ offer }: { offer: Offer }) {
  const { t, i18n } = useTranslation();
  const palette = usePalette();
  const labels = useOfferLabels();
  const locale = i18n.language;
  const location = useMerchantLocation(offer.merchantId).data ?? null;
  const respond = useRespondToOffer();
  const report = useReportOffer();
  const block = useBlockMerchant();
  const status = labels.statusOf(offer);
  const respondable = isRespondable(offer);
  const merchant = merchantLabel(offer.merchantName, t('offers.unknownMerchant'));
  const product = offer.productName ?? t('offers.unknownProduct');
  const busy = respond.isPending || report.isPending || block.isPending;

  const answer = (accept: boolean) =>
    respond.mutate(
      { offer, accept },
      {
        onSuccess: () => (accept ? undefined : router.back()),
        onError: (error) => Alert.alert(error instanceof OfferError ? t('offers.respond.notPossible') : t('offers.respond.failed')),
      },
    );

  const confirmDecline = () =>
    Alert.alert(t('offers.decline.title'), t('offers.decline.message'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('offers.decline.confirm'), style: 'destructive', onPress: () => answer(false) },
    ]);

  const startReport = () =>
    showActionSheet({
      title: t('offers.report.title'),
      message: t('offers.report.message'),
      cancelLabel: t('common.cancel'),
      actions: OFFER_REPORT_REASONS.map((reason) => ({
        label: t(`offers.report.reasons.${reason}`),
        onPress: () => report.mutate({ offerId: offer.id, reason }, { onSuccess: () => Alert.alert(t('offers.report.done')), onError: () => Alert.alert(t('offers.report.failed')) }),
      })),
    });

  const confirmBlock = () =>
    Alert.alert(t('offers.block.title', { merchant }), t('offers.block.message'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('offers.block.confirm'), style: 'destructive', onPress: () => block.mutate(offer.merchantId, { onSuccess: () => router.back(), onError: () => Alert.alert(t('offers.block.failed')) }) },
    ]);

  return (
    <>
      <Stack.Screen options={{ title: t('offers.detail.title') }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon="ellipsis.circle">
          <Stack.Toolbar.MenuAction icon="flag" onPress={startReport}>
            {t('offers.report.action')}
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="lock" destructive onPress={confirmBlock}>
            {t('offers.block.action', { merchant })}
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>
      <ScrollView testID="offer-detail" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Thumbnail uri={offer.productImage} size={160} fallbackIcon="offer" rounded={radius.lg} />
        </View>

        <View style={styles.merchantLine}>
          <Avatar name={merchant} uri={offer.merchantLogo} size={28} />
          <Text variant="bodySm" tone="muted" numberOfLines={1} style={styles.flex}>
            {t('offers.detail.from', { merchant })}
          </Text>
          <Badge label={labels.status(status)} tone={status === 'pending' || status === 'accepted' ? 'primary' : 'neutral'} />
        </View>

        <View style={styles.titleBlock}>
          <Text variant="heading" accessibilityRole="header">
            {product}
          </Text>
          {offer.productBrand ? (
            <Text variant="body" tone="muted">
              {offer.productBrand}
            </Text>
          ) : null}
        </View>

        <View style={[styles.priceCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.flex}>
            <Text variant="caption" tone="muted">
              {t('offers.detail.offerPrice')}
            </Text>
            <Text variant="displayMd" style={{ color: palette.primary }} testID="offer-price">
              {formatPrice(offer.offerPrice, OFFER_CURRENCY, locale)}
            </Text>
            {offer.regularPrice > offer.offerPrice ? (
              <Text variant="bodySm" tone="muted" style={styles.strike} accessibilityLabel={`${t('offers.detail.regularPrice')}: ${formatPrice(offer.regularPrice, OFFER_CURRENCY, locale)}`}>
                {formatPrice(offer.regularPrice, OFFER_CURRENCY, locale)}
              </Text>
            ) : null}
          </View>
          {offer.discountPercent > 0 ? <Badge label={t('offers.discount', { amount: offer.discountPercent })} tone="accent" /> : null}
        </View>

        <View style={styles.facts}>
          <Fact icon="calendar" text={status === 'expired' ? t('offers.expiry.expired') : t('offers.detail.validUntil', { date: formatDate(offer.expiresAt, locale), left: labels.expiry(offer.expiresAt) })} color={palette.textMuted} />
          {location ? <Fact icon="location" text={[location.name, location.address].filter(Boolean).join(' · ')} color={palette.textMuted} /> : null}
        </View>

        {offer.message ? (
          <View style={[styles.message, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text variant="overline" tone="muted">
              {t('offers.detail.message')}
            </Text>
            <Text variant="body">{offer.message}</Text>
          </View>
        ) : null}

        {status === 'accepted' ? <Notice tone="success" message={t('offers.detail.acceptedNote', { merchant })} /> : null}
        {status === 'declined' ? <Notice tone="info" message={t('offers.detail.declinedNote')} /> : null}
        {status === 'expired' ? <Notice tone="info" message={t('offers.detail.expiredNote')} /> : null}

        {respondable ? (
          <View style={styles.actions}>
            <Button testID="offer-accept" title={t('offers.accept')} loading={respond.isPending} disabled={busy} onPress={() => answer(true)} />
            <Button testID="offer-decline" title={t('offers.decline.action')} variant="secondary" disabled={busy} onPress={confirmDecline} />
          </View>
        ) : null}
      </ScrollView>
    </>
  );
}

function Fact({ icon, text, color }: { icon: 'calendar' | 'location'; text: string; color: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={16} color={color} />
      <Text variant="bodySm" tone="muted" style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl * 2 },
  skeletons: { padding: spacing.md, gap: spacing.md },
  flex: { flex: 1 },
  hero: { alignItems: 'center', paddingVertical: spacing.sm },
  merchantLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  titleBlock: { gap: spacing.xxs },
  priceCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, padding: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg },
  strike: { textDecorationLine: 'line-through' },
  facts: { gap: spacing.xs },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  message: { gap: spacing.xs, padding: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
