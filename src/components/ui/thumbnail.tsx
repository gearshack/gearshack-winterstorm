import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { radius } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

import { Icon, type IconName } from './icon';

export interface ThumbnailProps {
  uri: string | null;
  size: number;
  /** Symbol, wenn kein Bild da ist. */
  fallbackIcon?: IconName;
  rounded?: number;
}

/** Quadratisches Vorschaubild mit Platzhalter. Bilder werden zwischengespeichert (expo-image). */
export function Thumbnail({ uri, size, fallbackIcon = 'photo', rounded = radius.md }: ThumbnailProps) {
  const palette = usePalette();
  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: rounded, backgroundColor: palette.surfaceMuted }]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          cachePolicy="memory-disk"
          recyclingKey={uri}
          accessible={false}
        />
      ) : (
        <Icon name={fallbackIcon} size={Math.round(size * 0.4)} color={palette.textMuted} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
