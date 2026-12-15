import { useEffect } from 'react';
import { StyleSheet, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { radius } from '@/theme/tokens';
import { usePalette } from '@/theme/use-theme';

export interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

/** Platzhalter während des Ladens. Pulsiert nur, wenn "Bewegung reduzieren" aus ist. */
export function Skeleton({ width = '100%', height = 16, style }: SkeletonProps) {
  const palette = usePalette();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) return;
    opacity.value = withRepeat(withTiming(0.45, { duration: 900 }), -1, true);
  }, [opacity, reduceMotion]);

  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.base, { width, height, backgroundColor: palette.surfaceMuted }, animated, style]}
    />
  );
}

const styles = StyleSheet.create({ base: { borderRadius: radius.md } });
