import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { FormSection, SelectRow } from '@/components/ui/form';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { DateField } from '@/features/inventory/components/date-field';
import { useActivityLabel } from '@/features/loadouts/labels';
import { useActivityTypes, useLoadouts, useLoadoutWeights } from '@/features/loadouts/queries';
import { usePreferences } from '@/features/profile/queries';
import { LoadoutPicker } from '@/features/trips/components/loadout-picker';
import { useCreateTrip, useTrip, useUpdateTrip } from '@/features/trips/queries';
import type { Trip } from '@/features/trips/trip';
import { emptyTripForm, parseTripForm, tripFormFromTrip, type TripFormErrors, type TripFormValues } from '@/features/trips/trip-form';
import { ApiError } from '@/lib/api';
import { toDateOnly } from '@/lib/format';
import { spacing } from '@/theme/tokens';

/** Formular zum Anlegen (ohne `id`, optional mit `loadoutId`) und Ändern (`?id=`) einer Tour. */
export default function TripFormScreen() {
  const { id, loadoutId } = useLocalSearchParams<{ id?: string; loadoutId?: string }>();
  const { data: existing, isLoading } = useTrip(id);

  if (id && isLoading) {
    return (
      <View style={styles.loading}>
        <Skeleton height={48} />
        <Skeleton height={96} />
        <Skeleton height={48} />
      </View>
    );
  }

  // Key: Formular neu aufbauen, wenn eine andere Tour geöffnet wird.
  return <TripFormBody key={id ?? `new-${loadoutId ?? ''}`} existing={id ? (existing ?? undefined) : undefined} presetLoadoutId={loadoutId ?? null} />;
}

function TripFormBody({ existing, presetLoadoutId }: { existing: Trip | undefined; presetLoadoutId: string | null }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const create = useCreateTrip();
  const update = useUpdateTrip();
  const { data: activityTypes, isError: activitiesFailed, refetch: reloadActivities } = useActivityTypes();
  const { data: loadouts } = useLoadouts();
  const { weights } = useLoadoutWeights(loadouts);
  const { weightUnit } = usePreferences();
  const activityLabel = useActivityLabel();

  const initial = useMemo(() => (existing ? tripFormFromTrip(existing) : emptyTripForm(toDateOnly(new Date()), presetLoadoutId)), [existing, presetLoadoutId]);
  const [values, setValues] = useState<TripFormValues>(initial);
  const [errors, setErrors] = useState<TripFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  const saving = create.isPending || update.isPending;
  const chosenLoadout = values.loadoutId ? (loadouts?.find((loadout) => loadout.id === values.loadoutId) ?? null) : null;

  // Eine Aktivität, die die Tour schon hat, aber (noch) nicht in der Liste steht, bleibt wählbar.
  const activitySlugs = useMemo(() => {
    const known = (activityTypes ?? []).map((type) => type.slug);
    return values.activityType && !known.includes(values.activityType) ? [...known, values.activityType] : known;
  }, [activityTypes, values.activityType]);

  function set<K extends keyof TripFormValues>(key: K, value: TripFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    if (key === 'title' || key === 'location' || key === 'description') setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function changeStart(startDate: string | null) {
    if (!startDate) return;
    // Liegt das Ende nach der Änderung vor dem Beginn, rutscht es auf den Beginn.
    setValues((current) => ({ ...current, startDate, endDate: current.endDate && current.endDate < startDate ? startDate : current.endDate }));
    setErrors((current) => ({ ...current, startDate: undefined, endDate: undefined }));
  }

  function changeEnd(endDate: string | null) {
    setValues((current) => ({ ...current, endDate }));
    setErrors((current) => ({ ...current, endDate: undefined }));
  }

  function cancel() {
    if (!dirty) return router.back();
    Alert.alert(t('inventory.form.discardTitle'), t('inventory.form.discardMessage'), [
      { text: t('inventory.form.keepEditing'), style: 'cancel' },
      { text: t('inventory.form.discard'), style: 'destructive', onPress: () => router.back() },
    ]);
  }

  function save() {
    const parsed = parseTripForm(values);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setSaveError(null);

    const onError = (error: unknown) => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setSaveError(error instanceof ApiError && error.status === 0 ? t('common.offline') : t('trips.form.saveFailed'));
    };

    if (existing) {
      // Die Packliste bleibt nach dem Anlegen unverändert (Schnappschuss), sie wird hier nicht mitgeschrieben.
      const { title, description, location, startDate, endDate, activityType } = parsed.input;
      update.mutate(
        { previous: existing, changes: { title, description, location, startDate, endDate, activityType } },
        {
          onSuccess: () => {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            router.back();
          },
          onError,
        },
      );
    } else {
      create.mutate(parsed.input, {
        onSuccess: ({ trip }) => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          // Formular schließen und gleich die neue Tour öffnen, damit man die Ausrüstung abhaken kann.
          router.back();
          router.push(`/trips/${trip.id}`);
        },
        onError,
      });
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: existing ? t('trips.form.editTitle') : t('trips.form.addTitle'), headerShadowVisible: false }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button onPress={cancel}>{t('common.cancel')}</Stack.Toolbar.Button>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button variant="done" disabled={saving} onPress={save}>
          {saving ? t('common.saving') : t('common.save')}
        </Stack.Toolbar.Button>
      </Stack.Toolbar>

      <ScrollView
        testID="trip-form"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}>
        {saveError ? <Notice tone="error" message={saveError} /> : null}

        <FormSection title={t('trips.form.sections.basics')}>
          <TextField
            testID="field-title"
            label={t('trips.form.fields.title')}
            placeholder={t('trips.form.placeholders.title')}
            value={values.title}
            onChangeText={(text) => set('title', text)}
            error={errors.title ? t(`trips.form.errors.${errors.title}`) : undefined}
            autoCapitalize="sentences"
            returnKeyType="next"
          />
          <TextField
            testID="field-location"
            label={t('trips.form.fields.location')}
            placeholder={t('trips.form.placeholders.location')}
            value={values.location}
            onChangeText={(text) => set('location', text)}
            error={errors.location ? t(`trips.form.errors.${errors.location}`) : undefined}
            autoCapitalize="words"
            returnKeyType="next"
          />
          <TextField
            testID="field-description"
            label={t('trips.form.fields.description')}
            value={values.description}
            onChangeText={(text) => set('description', text)}
            error={errors.description ? t(`trips.form.errors.${errors.description}`) : undefined}
            multiline
          />
        </FormSection>

        <FormSection title={t('trips.form.sections.dates')}>
          <View style={styles.dateField}>
            <DateField
              label={t('trips.form.fields.startDate')}
              placeholder={values.startDate}
              value={values.startDate}
              onChange={changeStart}
              allowFuture
              clearable={false}
            />
            {errors.startDate ? (
              <Text variant="caption" tone="destructive" accessibilityLiveRegion="polite">
                {t(`trips.form.errors.${errors.startDate}`)}
              </Text>
            ) : null}
          </View>
          <View style={styles.dateField}>
            <DateField
              label={t('trips.form.fields.endDate')}
              placeholder={t('trips.form.placeholders.endDate')}
              value={values.endDate}
              onChange={changeEnd}
              allowFuture
              minimumDate={values.startDate}
              initialValue={values.startDate}
            />
            {errors.endDate ? (
              <Text variant="caption" tone="destructive" accessibilityLiveRegion="polite">
                {t(`trips.form.errors.${errors.endDate}`)}
              </Text>
            ) : null}
          </View>
        </FormSection>

        <FormSection title={t('trips.form.fields.activity')}>
          <View style={styles.chips} testID="activity-chips">
            {activitySlugs.map((slug) => (
              <Chip
                key={slug}
                label={activityLabel(slug)}
                selected={values.activityType === slug}
                onPress={() => set('activityType', values.activityType === slug ? null : slug)}
              />
            ))}
          </View>
          {activitiesFailed ? (
            <Text variant="caption" tone="muted" onPress={() => void reloadActivities()} accessibilityRole="button">
              {t('trips.form.activitiesFailed')}
            </Text>
          ) : null}
        </FormSection>

        <FormSection title={t('trips.form.sections.gear')}>
          {existing ? (
            <>
              <Text variant="body" tone="heading">
                {chosenLoadout?.name ?? t('trips.picker.none')}
              </Text>
              <Text variant="caption" tone="muted">
                {t('trips.form.loadoutLocked')}
              </Text>
            </>
          ) : (
            <>
              <SelectRow
                testID="field-loadout"
                label={t('trips.form.fields.loadout')}
                value={chosenLoadout?.name ?? null}
                placeholder={t('trips.form.placeholders.loadout')}
                onPress={() => setPickerOpen(true)}
              />
              <Text variant="caption" tone="muted">
                {t('trips.form.loadoutHelp')}
              </Text>
            </>
          )}
        </FormSection>
      </ScrollView>

      <LoadoutPicker
        visible={pickerOpen}
        loadouts={loadouts ?? []}
        weights={weights}
        selectedId={values.loadoutId}
        weightUnit={weightUnit}
        locale={locale}
        onSelect={(loadoutId) => {
          set('loadoutId', loadoutId);
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  loading: { padding: spacing.md, gap: spacing.md },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  dateField: { gap: spacing.xs },
});
