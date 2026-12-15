import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Avatar } from '@/features/community/components/avatar';
import { radius, spacing } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import type { Vip } from '../vip';

export interface VipRowProps {
  vip: Vip;
  onPress: (vip: Vip) => void;
}

/** Eine Zeile des VIP-Verzeichnisses: Bild, Name mit Marken für Hervorgehoben und Bestätigt, Anfang der Beschreibung, Follower. */
export const VipRow = memo(function VipRow({ vip, onPress }: VipRowProps) {
  const { t } = useTranslation();
  const palette = usePalette();
  const followers = t('vip.followers', { items: String(vip.followerCount) });
  return (
    <Pressable
      testID={`vip-${vip.slug}`}
      accessibilityRole="button"
      accessibilityLabel={[vip.name, vip.status === 'claimed' ? t('vip.verified') : null, vip.featured ? t('vip.featured') : null, followers].filter(Boolean).join(', ')}
      accessibilityHint={t('vip.rowHint')}
      onPress={() => onPress(vip)}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? palette.surfaceMuted : palette.surface, borderColor: palette.border }]}>
      <Avatar name={vip.name} uri={vip.avatar} size={56} />
      <View style={styles.text}>
        <View style={styles.nameLine}>
          <Text variant="subheading" numberOfLines={1} style={styles.name}>
            {vip.name}
          </Text>
          {vip.featured ? <Badge label={t('vip.featured')} tone="accent" /> : null}
        </View>
        {vip.bio ? (
          <Text variant="bodySm" tone="muted" numberOfLines={2}>
            {vip.bio}
          </Text>
        ) : null}
        <Text variant="caption" tone="muted">
          {followers}
        </Text>
      </View>
      <Icon name="chevron" size={14} color={palette.textMuted} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, paddingLeft: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, minHeight: 80 },
  text: { flex: 1, gap: spacing.xxs },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1 },
});
