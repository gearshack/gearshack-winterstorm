import { router, Stack, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useFeatureFlags } from '@/features/flags/queries';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

interface Section {
  key: 'board';
  /** Schalter des Webs, der den Bereich freigibt (hängt am Schalter `community`). */
  flag: string;
  href: Href;
  icon: IconName;
}

const SECTIONS: readonly Section[] = [{ key: 'board', flag: 'community_bulletin', href: '/community/board', icon: 'comment' }];

/** Einstieg in die Community: je ein Eintrag für jeden Bereich, den der Nutzer sehen darf. */
export default function CommunityHubScreen() {
  const { t } = useTranslation();
  const palette = usePalette();
  const { flags } = useFeatureFlags();
  const sections = SECTIONS.filter((section) => flags[section.flag] === true);

  return (
    <>
      <Stack.Screen options={{ title: t('community.title') }} />
      <ScrollView testID="community-hub" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        {sections.length === 0 ? (
          <EmptyState icon="comment" title={t('community.hub.empty.title')} message={t('community.hub.empty.message')} />
        ) : (
          sections.map((section) => (
            <Card
              key={section.key}
              testID={`community-section-${section.key}`}
              onPress={() => router.push(section.href)}
              accessibilityLabel={`${t(`community.hub.${section.key}.title`)}, ${t(`community.hub.${section.key}.description`)}`}>
              <View style={styles.row}>
                <View style={[styles.iconCircle, { backgroundColor: palette.primaryTint }]}>
                  <Icon name={section.icon} size={20} color={palette.primary} />
                </View>
                <View style={styles.text}>
                  <Text variant="subheading">{t(`community.hub.${section.key}.title`)}</Text>
                  <Text variant="bodySm" tone="muted">
                    {t(`community.hub.${section.key}.description`)}
                  </Text>
                </View>
                <Icon name="chevron" size={14} color={palette.textMuted} />
              </View>
            </Card>
          ))
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconCircle: { width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: spacing.xxs },
});
