import * as Haptics from 'expo-haptics';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { FormSection } from '@/components/ui/form';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { POST_TAGS, type BulletinPost, type BulletinReply, type PostTag } from '@/features/community/bulletin/bulletin';
import { contentCounter, parseContent, type ContentError } from '@/features/community/bulletin/bulletin-form';
import { useBulletinPost, useCreatePost, useCreateReply, useReplies, useUpdatePost } from '@/features/community/bulletin/queries';
import { useWriteErrorMessage } from '@/features/community/moderation';
import { FlagGate } from '@/features/flags/flag-gate';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function ComposeScreen() {
  return (
    <FlagGate flag="community_bulletin" redirectTo="/community">
      <ComposeRoute />
    </FlagGate>
  );
}

/**
 * Ein Bildschirm für drei Fälle: neuer Beitrag (ohne Parameter), Beitrag ändern (`id`) und auf einen Beitrag oder eine
 * Antwort antworten (`postId`, optional `parentId`).
 */
function ComposeRoute() {
  const { id, postId, parentId } = useLocalSearchParams<{ id?: string; postId?: string; parentId?: string }>();
  const editing = useBulletinPost(id);
  const replies = useReplies(postId);
  const { t } = useTranslation();

  if ((id && editing.isLoading) || (postId && parentId && replies.isLoading)) {
    return (
      <LoadingGroup style={styles.loading}>
        <Skeleton height={140} />
        <Skeleton height={48} />
      </LoadingGroup>
    );
  }

  if (id && !editing.data) {
    return (
      <>
        <Stack.Screen options={{ title: t('community.compose.editTitle') }} />
        <EmptyState icon="warning" title={t('community.detail.notFound')} message={t('community.detail.notFoundMessage')} actionLabel={t('common.back')} onAction={() => router.back()} />
      </>
    );
  }

  const parent = parentId ? (replies.data?.find((reply) => reply.id === parentId) ?? null) : null;
  // Key: Formular neu aufbauen, wenn ein anderer Beitrag oder eine andere Antwort geöffnet wird.
  return <ComposeBody key={id ?? `${postId ?? 'new'}-${parentId ?? ''}`} editing={id ? (editing.data ?? null) : null} replyPostId={postId ?? null} parent={parent} />;
}

function ComposeBody({ editing, replyPostId, parent }: { editing: BulletinPost | null; replyPostId: string | null; parent: BulletinReply | null }) {
  const { t } = useTranslation();
  const palette = usePalette();
  const writeError = useWriteErrorMessage();
  const createPost = useCreatePost();
  const updatePost = useUpdatePost();
  const createReply = useCreateReply();

  const replying = replyPostId !== null;
  const initialContent = editing?.content ?? '';
  const initialTag = editing?.tag ?? null;
  const [content, setContent] = useState(initialContent);
  const [tag, setTag] = useState<PostTag | null>(initialTag);
  const [contentError, setContentError] = useState<ContentError | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const dirty = content !== initialContent || tag !== initialTag;
  const saving = createPost.isPending || updatePost.isPending || createReply.isPending;
  const counter = contentCounter(content);

  function cancel() {
    if (!dirty) return router.back();
    Alert.alert(t('inventory.form.discardTitle'), t('inventory.form.discardMessage'), [
      { text: t('inventory.form.keepEditing'), style: 'cancel' },
      { text: t('inventory.form.discard'), style: 'destructive', onPress: () => router.back() },
    ]);
  }

  function save() {
    const parsed = parseContent(content);
    if (!parsed.ok) {
      setContentError(parsed.error);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setSaveError(null);

    const callbacks = {
      onSuccess: () => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.back();
      },
      onError: (error: unknown) => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setSaveError(writeError(error));
      },
    };

    if (replying) {
      createReply.mutate({ postId: replyPostId, content: parsed.content, parent }, callbacks);
    } else if (editing) {
      updatePost.mutate({ id: editing.id, input: { content: parsed.content, tag } }, callbacks);
    } else {
      createPost.mutate({ content: parsed.content, tag }, callbacks);
    }
  }

  const title = replying ? t('community.detail.reply') : editing ? t('community.compose.editTitle') : t('community.compose.addTitle');
  const action = replying ? t('community.detail.send') : t('community.compose.publish');
  const busy = replying ? t('community.detail.sending') : t('community.compose.publishing');

  return (
    <>
      <Stack.Screen options={{ title, headerShadowVisible: false }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button onPress={cancel}>{t('common.cancel')}</Stack.Toolbar.Button>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button variant="done" disabled={saving} onPress={save}>
          {saving ? busy : action}
        </Stack.Toolbar.Button>
      </Stack.Toolbar>

      <ScrollView
        testID="compose-form"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.content}>
        {saveError ? <Notice tone="error" message={saveError} /> : null}

        {replying && parent ? (
          <Text variant="bodySm" tone="muted" testID="replying-to">
            {t('community.detail.replyingTo', { name: parent.authorName ?? t('community.unknownMember') })}
          </Text>
        ) : null}

        <TextField
          testID="field-content"
          label={replying ? t('community.detail.reply') : t('community.compose.contentLabel')}
          placeholder={replying ? t('community.detail.replyPlaceholder') : t('community.compose.placeholder')}
          value={content}
          onChangeText={(text) => {
            setContent(text);
            setContentError(null);
          }}
          error={contentError ? t(`community.compose.errors.${contentError}`) : undefined}
          autoCapitalize="sentences"
          autoFocus
          multiline
        />
        <Text
          variant="caption"
          tone={counter.level === 'over' ? 'destructive' : 'muted'}
          style={[styles.counter, counter.level === 'warn' && { color: palette.accent }]}
          accessibilityLiveRegion={counter.level === 'ok' ? 'none' : 'polite'}>
          {t('community.compose.counter', { used: counter.used, max: counter.max })}
        </Text>

        {replying ? null : (
          <FormSection title={t('community.compose.tagLabel')}>
            <View style={styles.chips} testID="tag-chips">
              {POST_TAGS.map((value) => (
                <Chip key={value} label={t(`community.tags.${value}`)} selected={tag === value} onPress={() => setTag(tag === value ? null : value)} />
              ))}
            </View>
          </FormSection>
        )}

        {editing ? (
          <Text variant="caption" tone="muted">
            {t('community.compose.editHint')}
          </Text>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  loading: { padding: spacing.md, gap: spacing.md },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl * 2 },
  counter: { textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
