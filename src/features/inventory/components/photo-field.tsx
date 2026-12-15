import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Notice } from '@/components/ui/notice';
import { Text } from '@/components/ui/text';
import { showActionSheet } from '@/lib/action-sheet';
import { cfImageUrl } from '@/lib/images';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { pickPhoto, uploadPhoto, type PhotoSource } from '../photo-upload';

export interface PhotoFieldProps {
  /** Cloudflare-Bild-ID des gespeicherten Fotos. */
  imageId: string | null;
  /** Fremd-URL, solange noch kein Cloudflare-Foto da ist (z. B. aus dem Katalog). */
  fallbackUrl?: string | null;
  onChange: (imageId: string | null) => void;
  onBusyChange?: (busy: boolean) => void;
}

type Problem = 'denied' | 'uploadFailed' | null;

/** Foto aufnehmen oder wählen, hochladen und als Vorschau zeigen. Die Vorschau erscheint sofort lokal. */
export function PhotoField({ imageId, fallbackUrl, onChange, onBusyChange }: PhotoFieldProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);

  const remoteUri = cfImageUrl(imageId, 'card') ?? fallbackUrl ?? null;
  const preview = localUri ?? remoteUri;

  function setBusy(value: boolean) {
    setUploading(value);
    onBusyChange?.(value);
  }

  async function add(source: PhotoSource) {
    setProblem(null);
    try {
      const result = await pickPhoto(source);
      if (result.status === 'denied') return setProblem('denied');
      if (result.status === 'cancelled') return;

      setLocalUri(result.uri);
      setBusy(true);
      onChange(await uploadPhoto(result));
    } catch {
      setLocalUri(null);
      setProblem('uploadFailed');
    } finally {
      setBusy(false);
    }
  }

  function openMenu() {
    showActionSheet({
      title: t('inventory.form.sections.photo'),
      cancelLabel: t('common.cancel'),
      actions: [
        { label: t('inventory.form.photo.camera'), onPress: () => void add('camera') },
        { label: t('inventory.form.photo.library'), onPress: () => void add('library') },
        ...(preview
          ? [
              {
                label: t('inventory.form.photo.remove'),
                destructive: true,
                onPress: () => {
                  setLocalUri(null);
                  onChange(null);
                },
              },
            ]
          : []),
      ],
    });
  }

  return (
    <View style={styles.wrapper}>
      <Pressable
        testID="photo-field"
        accessibilityRole="button"
        accessibilityLabel={preview ? t('inventory.form.photo.change') : t('inventory.form.photo.add')}
        disabled={uploading}
        onPress={openMenu}
        style={[styles.box, { backgroundColor: palette.surfaceMuted, borderColor: palette.border }]}>
        {preview ? (
          <Image source={{ uri: preview }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessible={false} />
        ) : (
          <View style={styles.placeholder}>
            <Icon name="camera" size={28} color={palette.primary} />
            <Text variant="bodySm" tone="primary">
              {t('inventory.form.photo.add')}
            </Text>
          </View>
        )}
        {uploading ? (
          <View style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: `${palette.background}b3` }]} accessibilityLabel={t('inventory.form.photo.uploading')}>
            <ActivityIndicator color={palette.primary} />
            <Text variant="caption">{t('inventory.form.photo.uploading')}</Text>
          </View>
        ) : null}
      </Pressable>

      {problem === 'uploadFailed' ? <Notice tone="error" message={t('inventory.form.photo.uploadFailed')} /> : null}
      {problem === 'denied' ? (
        <>
          <Notice tone="info" message={t('inventory.form.photo.denied')} />
          <Button variant="secondary" title={t('inventory.form.photo.openSettings')} onPress={() => void Linking.openSettings()} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.sm },
  box: { height: 200, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  placeholder: { alignItems: 'center', gap: spacing.sm },
  overlay: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
});
