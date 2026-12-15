import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { fontFamily } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

/** Anfangsbuchstaben (höchstens zwei) für den Platzhalter; ohne Namen ein Fragezeichen. */
export function initialsOf(name: string | null): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const letters = words.length === 1 ? Array.from(words[0]).slice(0, 2) : [Array.from(words[0])[0], Array.from(words[words.length - 1])[0]];
  return letters.join('').toLocaleUpperCase();
}

export interface AvatarProps {
  name: string | null;
  uri: string | null;
  size?: number;
}

/** Rundes Profilbild; ohne Bild die Anfangsbuchstaben. Für VoiceOver steht der Name schon im Text daneben. */
export function Avatar({ name, uri, size = 36 }: AvatarProps) {
  const palette = usePalette();
  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: size / 2, backgroundColor: palette.primaryTint }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} cachePolicy="memory-disk" recyclingKey={uri} accessible={false} />
      ) : (
        <Text variant="caption" style={{ color: palette.primary, fontFamily: fontFamily.sansSemiBold, fontSize: Math.round(size * 0.36) }}>
          {initialsOf(name)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
