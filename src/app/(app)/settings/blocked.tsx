import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LoadingGroup } from '@/components/ui/loading-group';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useBlockedUsers, useUnblockUser, type BlockedUser } from '@/features/community/blocks';
import { Avatar } from '@/features/community/components/avatar';
import { spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

/** Blockierte Nutzer: Liste mit "Entsperren". Blockiert wird in der Pinnwand (und später in den Nachrichten). */
export default function BlockedUsersScreen() {
  const { t } = useTranslation();
  const palette = usePalette();
  const { data, isLoading, isError, refetch, isRefetching } = useBlockedUsers();
  const unblock = useUnblockUser();

  function release(user: BlockedUser) {
    unblock.mutate(user.id, { onError: () => Alert.alert(t('settings.blocked.unblockFailed')) });
  }

  const intro =
    (data?.length ?? 0) > 0 ? (
      <Text variant="bodySm" tone="muted" style={styles.intro}>
        {t('settings.blocked.intro')}
      </Text>
    ) : undefined;

  return (
    <>
      <Stack.Screen options={{ title: t('settings.blocked.title') }} />
      {isLoading ? (
        <LoadingGroup style={styles.skeletons}>
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} height={64} />
          ))}
        </LoadingGroup>
      ) : isError && !data ? (
        <EmptyState icon="warning" title={t('settings.blocked.error.title')} message={t('settings.blocked.error.message')} actionLabel={t('common.retry')} onAction={() => void refetch()} />
      ) : (
        <FlatList
          testID="blocked-list"
          data={data ?? []}
          keyExtractor={(user) => user.id}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={Separator}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={palette.primary} />}
          ListHeaderComponent={intro}
          ListEmptyComponent={<EmptyState icon="check" title={t('settings.blocked.empty.title')} message={t('settings.blocked.empty.message')} />}
          renderItem={({ item }) => (
            <View testID={`blocked-${item.id}`} style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Avatar name={item.name} uri={item.avatar} size={40} />
              <Text variant="subheading" numberOfLines={1} style={styles.name}>
                {item.name ?? t('community.unknownMember')}
              </Text>
              <Button
                testID={`unblock-${item.id}`}
                title={t('settings.blocked.unblock')}
                variant="secondary"
                disabled={unblock.isPending && unblock.variables === item.id}
                onPress={() => release(item)}
                style={styles.button}
              />
            </View>
          )}
        />
      )}
    </>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  skeletons: { padding: spacing.md, gap: spacing.sm },
  content: { padding: spacing.md, paddingBottom: spacing.xxl, flexGrow: 1 },
  intro: { marginBottom: spacing.md },
  separator: { height: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, paddingLeft: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12 },
  name: { flex: 1 },
  button: { minHeight: 44, paddingHorizontal: spacing.md },
});
