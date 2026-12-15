import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Notice } from '@/components/ui/notice';
import { SettingsGroup, SettingsRow } from '@/components/ui/settings-list';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { Avatar } from '@/features/community/components/avatar';
import { FlagGate } from '@/features/flags/flag-gate';
import { useVipTags } from '@/features/vip/components/use-vip-tags';
import { useToggleVipFollow, useVip, useVipLoadouts, type VipProfile } from '@/features/vip/queries';
import { isValidSlug, type VipLoadoutSummary } from '@/features/vip/vip';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export default function VipProfileScreen() {
  return (
    <FlagGate flag="vip_area" redirectTo="/community">
      <VipProfileContent />
    </FlagGate>
  );
}

/** VIP-Profil: Bild, Name, Beschreibung, Auftritte im Netz, ausgewählte Videos und die öffentlichen Packlisten; Folgen per Schaltfläche. */
function VipProfileContent() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t } = useTranslation();
  const query = useVip(isValidSlug(slug) ? slug : undefined);
  const vip = query.data ?? null;

  if (query.isLoading) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <LoadingGroup style={styles.skeletons}>
          <Skeleton height={88} />
          <Skeleton height={20} width="60%" />
          <Skeleton height={96} />
        </LoadingGroup>
      </>
    );
  }
  if (query.isError || !vip) {
    const failed = query.isError;
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <EmptyState
          icon="warning"
          title={failed ? t('vip.error.title') : t('vip.profile.notFound.title')}
          message={failed ? t('vip.error.message') : t('vip.profile.notFound.message')}
          actionLabel={failed ? t('common.retry') : t('common.back')}
          onAction={failed ? () => void query.refetch() : () => router.back()}
        />
      </>
    );
  }
  return <ProfileView vip={vip} />;
}

function ProfileView({ vip }: { vip: VipProfile }) {
  const { t } = useTranslation();
  const palette = usePalette();
  const follow = useToggleVipFollow();
  const loadouts = useVipLoadouts(vip.claimedByUserId);
  const tagsFor = useVipTags();

  const toggleFollow = () => follow.mutate({ vip, follow: !vip.isFollowing }, { onError: () => Alert.alert(t('vip.follow.failed')) });

  return (
    <>
      <Stack.Screen options={{ title: vip.name }} />
      <ScrollView testID="vip-profile" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Avatar name={vip.name} uri={vip.avatar} size={88} />
          <View style={styles.headerText}>
            <Text variant="heading" accessibilityRole="header" selectable>
              {vip.name}
            </Text>
            <View style={styles.badges}>
              {vip.status === 'claimed' ? <Badge label={t('vip.verified')} tone="primary" /> : null}
              {vip.featured ? <Badge label={t('vip.featured')} tone="accent" /> : null}
            </View>
            <Text variant="bodySm" tone="muted" testID="vip-followers">
              {t('vip.followers', { items: String(vip.followerCount) })}
            </Text>
          </View>
        </View>

        <Button
          testID="vip-follow"
          title={vip.isFollowing ? t('vip.follow.following') : t('vip.follow.action')}
          variant={vip.isFollowing ? 'secondary' : 'primary'}
          disabled={follow.isPending}
          onPress={toggleFollow}
        />

        {vip.status === 'curated' ? <Notice tone="info" message={t('vip.profile.curated', { name: vip.name })} /> : null}

        {vip.bio ? (
          <Text variant="body" selectable>
            {vip.bio}
          </Text>
        ) : null}

        {vip.socialLinks.length > 0 ? (
          <SettingsGroup title={t('vip.profile.links')}>
            {vip.socialLinks.map((link) => (
              <SettingsRow key={link.key} testID={`vip-link-${link.key}`} title={t(`vip.social.${link.key}`)} onPress={() => void WebBrowser.openBrowserAsync(link.url)} accessibilityHint={t('vip.openLinkHint')} />
            ))}
          </SettingsGroup>
        ) : null}

        {vip.videos.length > 0 ? (
          <View style={styles.section}>
            <Text variant="overline" tone="muted" accessibilityRole="header">
              {t('vip.profile.videos')}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.videos}>
              {vip.videos.map((video) => (
                <Pressable key={video.id} testID={`vip-video-${video.id}`} accessibilityRole="link" accessibilityLabel={t('vip.profile.video')} accessibilityHint={t('vip.openLinkHint')} onPress={() => void WebBrowser.openBrowserAsync(video.watchUrl)} style={[styles.video, { backgroundColor: palette.surfaceMuted }]}>
                  <Image source={{ uri: video.thumbnail }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessible={false} />
                  <View style={styles.play}>
                    <Icon name="play" size={16} color="#ffffff" />
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {vip.claimedByUserId ? (
          <View style={styles.section}>
            <Text variant="overline" tone="muted" accessibilityRole="header">
              {t('vip.profile.loadouts')}
            </Text>
            {loadouts.isLoading ? <Skeleton height={72} /> : null}
            {loadouts.isError ? <Notice tone="error" message={t('vip.error.message')} /> : null}
            {loadouts.data?.length === 0 ? (
              <Text variant="bodySm" tone="muted">
                {t('vip.profile.noLoadouts')}
              </Text>
            ) : null}
            {(loadouts.data ?? []).map((loadout) => (
              <LoadoutCard key={loadout.id} loadout={loadout} tags={tagsFor(loadout)} />
            ))}
          </View>
        ) : null}
      </ScrollView>
    </>
  );
}

function LoadoutCard({ loadout, tags }: { loadout: VipLoadoutSummary; tags: string[] }) {
  const { t } = useTranslation();
  const palette = usePalette();
  return (
    <Pressable
      testID={`vip-loadout-${loadout.id}`}
      accessibilityRole="button"
      accessibilityLabel={[loadout.name, ...tags].join(', ')}
      accessibilityHint={t('vip.profile.loadoutHint')}
      onPress={() => router.push(`/community/vip/loadout/${loadout.id}`)}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? palette.surfaceMuted : palette.surface, borderColor: palette.border }]}>
      <View style={styles.cardText}>
        <Text variant="subheading" numberOfLines={2}>
          {loadout.name}
        </Text>
        {loadout.description ? (
          <Text variant="bodySm" tone="muted" numberOfLines={2}>
            {loadout.description}
          </Text>
        ) : null}
        {tags.length > 0 ? (
          <View style={styles.badges}>
            {tags.map((tag) => (
              <Badge key={tag} label={tag} tone="primary" />
            ))}
          </View>
        ) : null}
      </View>
      <Icon name="chevron" size={14} color={palette.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
  skeletons: { padding: spacing.md, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1, gap: spacing.xs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  section: { gap: spacing.sm },
  videos: { gap: spacing.sm },
  video: { width: 176, height: 99, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  play: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg },
  cardText: { flex: 1, gap: spacing.xs },
});
