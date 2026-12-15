import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { FormSection } from '@/components/ui/form';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { DateField } from '@/features/inventory/components/date-field';
import { useActivityLabel } from '@/features/loadouts/labels';
import { SEASONS, type Loadout, type Season } from '@/features/loadouts/loadout';
import {
  emptyLoadoutForm,
  loadoutFormFromLoadout,
  parseLoadoutForm,
  type LoadoutFormErrors,
  type LoadoutFormValues,
} from '@/features/loadouts/loadout-form';
import { useActivityTypes, useCreateLoadout, useLoadout, useUpdateLoadout } from '@/features/loadouts/queries';
import { ApiError } from '@/lib/api';
import { spacing } from '@/theme/tokens';

/** Formular zum Anlegen (ohne `id`) und Ändern (`?id=`) einer Packliste. */
export default function LoadoutFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data: existing, isLoading } = useLoadout(id);

  if (id && isLoading) {
    return (
      <View style={styles.loading}>
        <Skeleton height={48} />
        <Skeleton height={96} />
        <Skeleton height={48} />
      </View>
    );
  }

  // Key: Formular neu aufbauen, wenn eine andere Packliste geöffnet wird.
  return <LoadoutFormBody key={id ?? 'new'} existing={id ? (existing ?? undefined) : undefined} />;
}

function LoadoutFormBody({ existing }: { existing: Loadout | undefined }) {
  const { t } = useTranslation();
  const create = useCreateLoadout();
  const update = useUpdateLoadout();
  const { data: activityTypes, isError: activitiesFailed, refetch: reloadActivities } = useActivityTypes();
  const activityLabel = useActivityLabel();

  const initial = useMemo(() => (existing ? loadoutFormFromLoadout(existing) : emptyLoadoutForm()), [existing]);
  const [values, setValues] = useState<LoadoutFormValues>(initial);
  const [errors, setErrors] = useState<LoadoutFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  const saving = create.isPending || update.isPending;

  // Aktivitäten, die die Packliste schon hat, aber (noch) nicht in der Liste stehen, bleiben wählbar.
  const activitySlugs = useMemo(() => {
    const known = (activityTypes ?? []).map((type) => type.slug);
    return [...known, ...values.activityTypes.filter((slug) => !known.includes(slug))];
  }, [activityTypes, values.activityTypes]);

  function set<K extends keyof LoadoutFormValues>(key: K, value: LoadoutFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    if (key === 'name' || key === 'description') setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function toggleActivity(slug: string) {
    set('activityTypes', values.activityTypes.includes(slug) ? values.activityTypes.filter((entry) => entry !== slug) : [...values.activityTypes, slug]);
  }

  function toggleSeason(season: Season) {
    set('seasons', values.seasons.includes(season) ? values.seasons.filter((entry) => entry !== season) : [...values.seasons, season]);
  }

  function cancel() {
    if (!dirty) return router.back();
    Alert.alert(t('inventory.form.discardTitle'), t('inventory.form.discardMessage'), [
      { text: t('inventory.form.keepEditing'), style: 'cancel' },
      { text: t('inventory.form.discard'), style: 'destructive', onPress: () => router.back() },
    ]);
  }

  function save() {
    const parsed = parseLoadoutForm(values);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setSaveError(null);

    const onError = (error: unknown) => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setSaveError(error instanceof ApiError && error.status === 0 ? t('common.offline') : t('loadouts.form.saveFailed'));
    };

    if (existing) {
      update.mutate(
        { id: existing.id, changes: parsed.input },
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
        onSuccess: (created) => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          // Formular schließen und gleich die neue (noch leere) Packliste öffnen, damit man Ausrüstung hinzufügen kann.
          router.back();
          router.push(`/loadouts/${created.id}`);
        },
        onError,
      });
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: existing ? t('loadouts.form.editTitle') : t('loadouts.form.addTitle'), headerShadowVisible: false }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button onPress={cancel}>{t('common.cancel')}</Stack.Toolbar.Button>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button variant="done" disabled={saving} onPress={save}>
          {saving ? t('common.saving') : t('common.save')}
        </Stack.Toolbar.Button>
      </Stack.Toolbar>

      <ScrollView
        testID="loadout-form"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}>
        {saveError ? <Notice tone="error" message={saveError} /> : null}

        <FormSection title={t('loadouts.form.sections.basics')}>
          <TextField
            testID="field-name"
            label={t('loadouts.form.fields.name')}
            placeholder={t('loadouts.form.placeholders.name')}
            value={values.name}
            onChangeText={(text) => set('name', text)}
            error={errors.name ? t(`loadouts.form.errors.${errors.name}`) : undefined}
            autoCapitalize="sentences"
            returnKeyType="next"
          />
          <TextField
            testID="field-description"
            label={t('loadouts.form.fields.description')}
            value={values.description}
            onChangeText={(text) => set('description', text)}
            error={errors.description ? t(`loadouts.form.errors.${errors.description}`) : undefined}
            multiline
          />
          <DateField
            label={t('loadouts.form.fields.tripDate')}
            placeholder={t('loadouts.form.placeholders.tripDate')}
            value={values.tripDate}
            onChange={(value) => set('tripDate', value)}
            allowFuture
          />
        </FormSection>

        <FormSection title={t('loadouts.form.fields.activities')}>
          <View style={styles.chips} testID="activity-chips">
            {activitySlugs.map((slug) => (
              <Chip key={slug} label={activityLabel(slug)} selected={values.activityTypes.includes(slug)} onPress={() => toggleActivity(slug)} />
            ))}
          </View>
          {activitiesFailed ? (
            <Text variant="caption" tone="muted" onPress={() => void reloadActivities()} accessibilityRole="button">
              {t('loadouts.form.activitiesFailed')}
            </Text>
          ) : null}
        </FormSection>

        <FormSection title={t('loadouts.form.fields.seasons')}>
          <View style={styles.chips} testID="season-chips">
            {SEASONS.map((season) => (
              <Chip key={season} label={t(`loadouts.seasons.${season}`)} selected={values.seasons.includes(season)} onPress={() => toggleSeason(season)} />
            ))}
          </View>
        </FormSection>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  loading: { padding: spacing.md, gap: spacing.md },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
