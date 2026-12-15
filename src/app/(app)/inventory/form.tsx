import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { Notice } from '@/components/ui/notice';
import { FormSection, Segmented, SelectRow, SwitchRow } from '@/components/ui/form';
import { Skeleton } from '@/components/ui/skeleton';
import { TextField } from '@/components/ui/text-field';
import { categoryBreadcrumb, classificationFor } from '@/features/categories';
import { useCategoryIndex } from '@/features/categories/queries';
import { CategoryPicker } from '@/features/inventory/components/category-picker';
import { DateField } from '@/features/inventory/components/date-field';
import { PhotoField } from '@/features/inventory/components/photo-field';
import {
  emptyGearForm,
  gearFormFromItem,
  parseGearForm,
  type GearFormErrors,
  type GearFormValues,
} from '@/features/inventory/gear-form';
import { GEAR_CONDITIONS, GEAR_STATUSES, type GearItem, type GearItemInput } from '@/features/inventory/gear-item';
import { useCreateGearItem, useGearItem, useUpdateGearItem } from '@/features/inventory/queries';
import { usePreferences } from '@/features/profile/queries';
import { ApiError } from '@/lib/api';
import { entryUnit } from '@/lib/units';
import { spacing } from '@/theme/tokens';

/** Formular zum Anlegen (ohne `id`) und Ändern (`?id=`) von Ausrüstung. */
export default function GearFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { weightUnit, currency } = usePreferences();
  const { data: existing, isLoading } = useGearItem(id);

  if (id && isLoading) {
    return (
      <View style={styles.loading}>
        <Skeleton height={200} />
        <Skeleton height={48} />
        <Skeleton height={48} />
      </View>
    );
  }

  // Key: Formular neu aufbauen, wenn ein anderes Teil geöffnet wird.
  return <GearFormBody key={id ?? 'new'} existing={id ? (existing ?? undefined) : undefined} weightUnit={weightUnit} currency={currency} />;
}

function GearFormBody({
  existing,
  weightUnit,
  currency,
}: {
  existing: GearItem | undefined;
  weightUnit: ReturnType<typeof usePreferences>['weightUnit'];
  currency: string;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const { index } = useCategoryIndex();
  const create = useCreateGearItem();
  const update = useUpdateGearItem();

  const initial = useMemo(() => (existing ? gearFormFromItem(existing, weightUnit) : emptyGearForm(currency)), [existing, weightUnit, currency]);
  const [values, setValues] = useState<GearFormValues>(initial);
  const [errors, setErrors] = useState<GearFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  const saving = create.isPending || update.isPending;
  const unitLabel = entryUnit(weightUnit);

  function set<K extends keyof GearFormValues>(key: K, value: GearFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key]) setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function errorText(key: keyof GearFormValues): string | undefined {
    const code = errors[key];
    return code ? t(`inventory.form.errors.${code}`) : undefined;
  }

  function cancel() {
    if (!dirty) return router.back();
    Alert.alert(t('inventory.form.discardTitle'), t('inventory.form.discardMessage'), [
      { text: t('inventory.form.keepEditing'), style: 'cancel' },
      { text: t('inventory.form.discard'), style: 'destructive', onPress: () => router.back() },
    ]);
  }

  function save() {
    const parsed = parseGearForm(values, weightUnit);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setSaveError(null);

    const input: Partial<GearItemInput> = { ...parsed.input };
    // Die Kategorie-Spalten nur anfassen, wenn sich die Auswahl geändert hat (oder das Teil neu ist),
    // damit ein nicht geladener Kategoriebaum bestehende Einordnungen nie überschreibt.
    if (!existing || values.classificationId !== initial.classificationId) {
      Object.assign(
        input,
        values.classificationId
          ? classificationFor(index, values.classificationId)
          : { categoryId: null, subcategoryId: null, productTypeId: null },
      );
    }

    const onError = (error: unknown) => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setSaveError(error instanceof ApiError && error.status === 0 ? t('common.offline') : t('inventory.form.saveFailed'));
    };
    const onSuccess = () => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    };

    if (existing) update.mutate({ id: existing.id, changes: input }, { onSuccess, onError });
    else create.mutate(input as GearItemInput, { onSuccess, onError });
  }

  return (
    <>
      <Stack.Screen options={{ title: existing ? t('inventory.form.editTitle') : t('inventory.form.addTitle'), headerShadowVisible: false }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button onPress={cancel}>{t('common.cancel')}</Stack.Toolbar.Button>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button variant="done" disabled={saving || photoBusy} onPress={save}>
          {saving ? t('common.saving') : t('common.save')}
        </Stack.Toolbar.Button>
      </Stack.Toolbar>

      <ScrollView
        testID="gear-form"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}>
        {saveError ? <Notice tone="error" message={saveError} /> : null}

        <FormSection title={t('inventory.form.sections.photo')}>
          <PhotoField
            imageId={values.primaryImageCfId}
            fallbackUrl={existing?.primaryImageUrl}
            onChange={(imageId) => set('primaryImageCfId', imageId)}
            onBusyChange={setPhotoBusy}
          />
        </FormSection>

        <FormSection title={t('inventory.form.sections.basics')}>
          <TextField
            testID="field-name"
            label={t('inventory.form.fields.name')}
            placeholder={t('inventory.form.placeholders.name')}
            value={values.name}
            onChangeText={(text) => set('name', text)}
            error={errorText('name')}
            autoCapitalize="sentences"
            returnKeyType="next"
          />
          <TextField
            label={t('inventory.form.fields.brand')}
            placeholder={t('inventory.form.placeholders.brand')}
            value={values.brand}
            onChangeText={(text) => set('brand', text)}
            autoCapitalize="words"
          />
          <TextField label={t('inventory.form.fields.model')} value={values.modelNumber} onChangeText={(text) => set('modelNumber', text)} />
          <SelectRow
            testID="field-category"
            label={t('inventory.form.fields.category')}
            placeholder={t('inventory.form.placeholders.category')}
            value={values.classificationId ? categoryBreadcrumb(index, values.classificationId, locale) : null}
            onPress={() => setPickerOpen(true)}
          />
        </FormSection>

        <FormSection title={t('inventory.form.sections.details')}>
          <View style={styles.pair}>
            <View style={styles.pairItem}>
              <TextField
                testID="field-weight"
                label={t('inventory.form.fields.weight')}
                value={values.weight}
                onChangeText={(text) => set('weight', text)}
                error={errorText('weight')}
                keyboardType="decimal-pad"
                suffix={unitLabel}
              />
            </View>
            <View style={styles.pairItem}>
              <TextField
                label={t('inventory.form.fields.quantity')}
                value={values.quantity}
                onChangeText={(text) => set('quantity', text)}
                error={errorText('quantity')}
                keyboardType="number-pad"
              />
            </View>
          </View>
          <View style={styles.pair}>
            <View style={styles.pairItem}>
              <TextField label={t('inventory.form.fields.size')} value={values.size} onChangeText={(text) => set('size', text)} />
            </View>
            <View style={styles.pairItem}>
              <TextField label={t('inventory.form.fields.color')} value={values.color} onChangeText={(text) => set('color', text)} />
            </View>
          </View>
          <TextField
            label={t('inventory.form.fields.volume')}
            value={values.volumeLiters}
            onChangeText={(text) => set('volumeLiters', text)}
            error={errorText('volumeLiters')}
            keyboardType="decimal-pad"
            suffix="L"
          />
          <TextField label={t('inventory.form.fields.materials')} value={values.materials} onChangeText={(text) => set('materials', text)} />
        </FormSection>

        <FormSection title={t('inventory.form.sections.state')}>
          <Segmented
            label={t('inventory.form.fields.status')}
            value={values.status}
            onChange={(status) => set('status', status)}
            options={GEAR_STATUSES.map((status) => ({ value: status, label: t(`inventory.status.${status}`) }))}
          />
          <Segmented
            label={t('inventory.form.fields.condition')}
            value={values.condition}
            onChange={(condition) => set('condition', condition)}
            options={GEAR_CONDITIONS.map((condition) => ({ value: condition, label: t(`inventory.condition.${condition}`) }))}
          />
          <SwitchRow label={t('inventory.form.fields.favourite')} value={values.isFavourite} onValueChange={(value) => set('isFavourite', value)} />
        </FormSection>

        <FormSection title={t('inventory.form.sections.purchase')}>
          <View style={styles.pair}>
            <View style={styles.priceField}>
              <TextField
                label={t('inventory.form.fields.price')}
                value={values.pricePaid}
                onChangeText={(text) => set('pricePaid', text)}
                error={errorText('pricePaid')}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.currencyField}>
              <TextField
                label={t('inventory.form.fields.currency')}
                value={values.currency}
                onChangeText={(text) => set('currency', text.toUpperCase())}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={3}
              />
            </View>
          </View>
          <DateField
            label={t('inventory.form.fields.purchaseDate')}
            placeholder={t('inventory.form.placeholders.purchaseDate')}
            value={values.purchaseDate}
            onChange={(value) => set('purchaseDate', value)}
          />
          <TextField label={t('inventory.form.fields.retailer')} value={values.retailer} onChangeText={(text) => set('retailer', text)} />
          <TextField
            label={t('inventory.form.fields.productUrl')}
            placeholder={t('inventory.form.placeholders.productUrl')}
            value={values.productUrl}
            onChangeText={(text) => set('productUrl', text)}
            error={errorText('productUrl')}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </FormSection>

        <FormSection title={t('inventory.form.sections.notes')}>
          <TextField
            label={t('inventory.form.fields.description')}
            value={values.description}
            onChangeText={(text) => set('description', text)}
            multiline
          />
          <TextField label={t('inventory.form.fields.notes')} value={values.notes} onChangeText={(text) => set('notes', text)} multiline />
        </FormSection>
      </ScrollView>

      <CategoryPicker
        visible={pickerOpen}
        index={index}
        locale={locale}
        selectedId={values.classificationId}
        onSelect={(selected) => set('classificationId', selected)}
        onClose={() => setPickerOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  loading: { padding: spacing.md, gap: spacing.md },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
  pair: { flexDirection: 'row', gap: spacing.md },
  pairItem: { flex: 1 },
  priceField: { flex: 2 },
  currencyField: { flex: 1 },
});
