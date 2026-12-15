import * as Haptics from 'expo-haptics';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { FormSection } from '@/components/ui/form';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { parseProfileForm, PROFILE_LIMITS, profileFormFromProfile, type ProfileFormErrors, type ProfileFormValues } from '@/features/profile/profile-form';
import { useProfile, useUpdateProfile, type Profile } from '@/features/profile/queries';
import { spacing } from '@/theme/tokens';

/** Profil bearbeiten: Anzeigename, Spitzname, Beschreibung. Foto und Ort pflegt man vorerst im Web (siehe docs/ROADMAP.md). */
export default function ProfileScreen() {
  const { t } = useTranslation();
  const { data: profile, isLoading, refetch } = useProfile();

  if (isLoading) {
    return (
      <LoadingGroup style={styles.loading}>
        <Skeleton height={48} />
        <Skeleton height={48} />
        <Skeleton height={120} />
      </LoadingGroup>
    );
  }
  if (!profile) {
    return <EmptyState icon="warning" title={t('settings.error.title')} message={t('settings.error.message')} actionLabel={t('common.retry')} onAction={() => void refetch()} />;
  }
  return <ProfileBody profile={profile} />;
}

function ProfileBody({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  const update = useUpdateProfile();
  const [initial] = useState(() => profileFormFromProfile(profile));
  const [values, setValues] = useState<ProfileFormValues>(initial);
  const [errors, setErrors] = useState<ProfileFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  function set<K extends keyof ProfileFormValues>(key: K, value: ProfileFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function cancel() {
    if (!dirty) return router.back();
    Alert.alert(t('inventory.form.discardTitle'), t('inventory.form.discardMessage'), [
      { text: t('inventory.form.keepEditing'), style: 'cancel' },
      { text: t('inventory.form.discard'), style: 'destructive', onPress: () => router.back() },
    ]);
  }

  function save() {
    const parsed = parseProfileForm(values);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setSaveError(null);
    update.mutate(parsed.changes, {
      onSuccess: () => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.back();
      },
      onError: () => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setSaveError(t('settings.saveFailed'));
      },
    });
  }

  return (
    <>
      <Stack.Screen options={{ title: t('settings.profile.title'), headerShadowVisible: false }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button onPress={cancel}>{t('common.cancel')}</Stack.Toolbar.Button>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button variant="done" disabled={update.isPending} onPress={save}>
          {update.isPending ? t('common.saving') : t('common.save')}
        </Stack.Toolbar.Button>
      </Stack.Toolbar>

      <ScrollView
        testID="profile-form"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}>
        {saveError ? <Notice tone="error" message={saveError} /> : null}

        <FormSection>
          <TextField
            testID="field-display-name"
            label={t('settings.profile.displayName')}
            value={values.displayName}
            onChangeText={(text) => set('displayName', text)}
            error={errors.displayName ? t(`settings.profile.errors.displayName.${errors.displayName}`, { min: PROFILE_LIMITS.displayName.min, max: PROFILE_LIMITS.displayName.max }) : undefined}
            autoCapitalize="words"
            autoComplete="name"
            returnKeyType="next"
          />
          <TextField
            testID="field-trail-name"
            label={t('settings.profile.trailName')}
            placeholder={t('settings.profile.trailNamePlaceholder')}
            value={values.trailName}
            onChangeText={(text) => set('trailName', text)}
            error={errors.trailName ? t(`settings.profile.errors.trailName.${errors.trailName}`, { min: PROFILE_LIMITS.trailName.min, max: PROFILE_LIMITS.trailName.max }) : undefined}
            autoCapitalize="words"
            returnKeyType="next"
          />
          <View style={styles.bio}>
            <TextField
              testID="field-bio"
              label={t('settings.profile.bio')}
              value={values.bio}
              onChangeText={(text) => set('bio', text)}
              error={errors.bio ? t('settings.profile.errors.bio', { max: PROFILE_LIMITS.bio.max }) : undefined}
              autoCapitalize="sentences"
              multiline
            />
            <Text variant="caption" tone={Array.from(values.bio).length > PROFILE_LIMITS.bio.max ? 'destructive' : 'muted'} style={styles.counter}>
              {t('settings.profile.bioCounter', { used: Array.from(values.bio).length, max: PROFILE_LIMITS.bio.max })}
            </Text>
          </View>
        </FormSection>

        <Text variant="caption" tone="muted">
          {t('settings.profile.webHint')}
        </Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  loading: { padding: spacing.md, gap: spacing.md },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl * 2 },
  bio: { gap: spacing.xs },
  counter: { textAlign: 'right' },
});
