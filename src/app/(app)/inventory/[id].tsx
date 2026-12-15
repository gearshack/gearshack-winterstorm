import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { categoryBreadcrumb } from '@/features/categories';
import { useCategoryIndex } from '@/features/categories/queries';
import { gearItemImage, type GearItem } from '@/features/inventory/gear-item';
import { useDeleteGearItem, useGearItem, useToggleFavourite } from '@/features/inventory/queries';
import { usePreferences } from '@/features/profile/queries';
import { formatDate, formatPrice, formatWeight } from '@/lib/format';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function GearDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const palette = usePalette();
  const locale = i18n.language;
  const { data: item, isLoading } = useGearItem(id);
  const { index } = useCategoryIndex();
  const { weightUnit } = usePreferences();
  const toggleFavourite = useToggleFavourite();
  const remove = useDeleteGearItem();

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <Skeleton height={260} />
        <Skeleton height={28} width="70%" />
        <Skeleton height={18} width="40%" />
      </View>
    );
  }

  if (!item) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState icon="warning" title={t('inventory.detail.notFound')} actionLabel={t('common.back')} onAction={() => router.back()} />
      </>
    );
  }

  const image = gearItemImage(item, 'fullsize');
  const category = categoryBreadcrumb(index, item.productTypeId ?? item.subcategoryId ?? item.categoryId, locale);

  function confirmDelete(target: GearItem) {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(t('inventory.detail.deleteTitle', { name: target.name }), t('inventory.detail.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () =>
          remove.mutate(target.id, {
            onSuccess: () => router.back(),
            onError: () => Alert.alert(t('inventory.detail.deleteFailed')),
          }),
      },
    ]);
  }

  const facts: { label: string; value: string }[] = [
    { label: t('inventory.detail.fields.weight'), value: formatWeight(item.weightGrams, weightUnit, locale) },
    { label: t('inventory.detail.fields.quantity'), value: String(item.quantity) },
    ...(item.quantity > 1 && item.weightGrams !== null
      ? [{ label: t('inventory.detail.fields.totalWeight'), value: formatWeight(item.weightGrams * item.quantity, weightUnit, locale) }]
      : []),
  ];

  const specs: [string, string | null][] = [
    [t('inventory.detail.fields.category'), category || null],
    [t('inventory.detail.fields.model'), item.modelNumber],
    [t('inventory.detail.fields.size'), item.size],
    [t('inventory.detail.fields.color'), item.color],
    [t('inventory.detail.fields.volume'), item.volumeLiters === null ? null : t('inventory.detail.liters', { value: item.volumeLiters })],
    [t('inventory.detail.fields.materials'), item.materials],
  ];
  const purchase: [string, string | null][] = [
    [t('inventory.detail.fields.price'), item.pricePaid === null ? null : formatPrice(item.pricePaid, item.currency, locale)],
    [t('inventory.detail.fields.purchaseDate'), item.purchaseDate ? formatDate(item.purchaseDate, locale) : null],
    [t('inventory.detail.fields.retailer'), item.retailer],
  ];

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon={item.isFavourite ? 'star.fill' : 'star'}
          accessibilityLabel={item.isFavourite ? t('inventory.detail.unfavourite') : t('inventory.detail.favourite')}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            toggleFavourite.mutate({ id: item.id, isFavourite: !item.isFavourite });
          }}
        />
        <Stack.Toolbar.Menu icon="ellipsis.circle">
          <Stack.Toolbar.MenuAction icon="pencil" onPress={() => router.push({ pathname: '/inventory/form', params: { id: item.id } })}>
            {t('inventory.detail.edit')}
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="trash" destructive onPress={() => confirmDelete(item)}>
            {t('inventory.detail.delete')}
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>

      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <View style={[styles.hero, { backgroundColor: palette.surfaceMuted }]}>
          {image ? (
            <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="contain" transition={200} accessibilityLabel={item.name} />
          ) : (
            <Icon name="gear" size={56} color={palette.textMuted} />
          )}
        </View>

        <View style={styles.titleBlock}>
          <Text variant="displayMd" selectable>
            {item.name}
          </Text>
          {item.brand ? (
            <Text variant="body" tone="muted" selectable>
              {item.brand}
            </Text>
          ) : null}
          <View style={styles.badges}>
            <Badge label={t(`inventory.status.${item.status}`)} tone={item.status === 'own' ? 'primary' : item.status === 'wishlist' ? 'accent' : 'neutral'} />
            <Badge label={t(`inventory.condition.${item.condition}`)} />
          </View>
        </View>

        <View style={styles.facts}>
          {facts.map((fact) => (
            <Card key={fact.label} style={styles.fact}>
              <Text variant="overline" tone="muted">
                {fact.label}
              </Text>
              <Text variant="heading" numberOfLines={1} adjustsFontSizeToFit>
                {fact.value}
              </Text>
            </Card>
          ))}
        </View>

        <DetailSection title={t('inventory.detail.sections.specs')} rows={specs} />
        <DetailSection title={t('inventory.detail.sections.purchase')} rows={purchase} />

        {item.description ? (
          <TextSection title={t('inventory.detail.sections.description')} text={item.description} />
        ) : null}
        {item.notes ? <TextSection title={t('inventory.detail.sections.notes')} text={item.notes} /> : null}

        {item.productUrl ? (
          <Button
            variant="secondary"
            title={t('inventory.detail.productLink')}
            icon={<Icon name="link" size={16} color={palette.text} />}
            onPress={() => void WebBrowser.openBrowserAsync(item.productUrl as string)}
          />
        ) : null}
      </ScrollView>
    </>
  );
}

function DetailSection({ title, rows }: { title: string; rows: [string, string | null][] }) {
  const palette = usePalette();
  const present = rows.filter((row): row is [string, string] => row[1] !== null && row[1] !== '');
  if (present.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text variant="overline" tone="muted">
        {title}
      </Text>
      <Card style={styles.list}>
        {present.map(([label, value], i) => (
          <View
            key={label}
            style={[styles.detailRow, i > 0 && { borderTopColor: palette.border, borderTopWidth: StyleSheet.hairlineWidth }]}
            accessible
            accessibilityLabel={`${label}: ${value}`}>
            <Text variant="bodySm" tone="muted" style={styles.detailLabel}>
              {label}
            </Text>
            <Text variant="bodySm" tone="heading" selectable style={styles.detailValue}>
              {value}
            </Text>
          </View>
        ))}
      </Card>
    </View>
  );
}

function TextSection({ title, text }: { title: string; text: string }) {
  return (
    <View style={styles.section}>
      <Text variant="overline" tone="muted">
        {title}
      </Text>
      <Text variant="body" selectable>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { padding: spacing.md, gap: spacing.md },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl },
  hero: { height: 260, borderRadius: radius.xl, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  titleBlock: { gap: spacing.xs },
  badges: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fact: { flexGrow: 1, flexBasis: '30%', minWidth: 96 },
  section: { gap: spacing.sm },
  list: { gap: 0, paddingVertical: 0 },
  detailRow: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.sm + 2 },
  detailLabel: { flexBasis: '38%' },
  detailValue: { flex: 1, textAlign: 'right' },
});
