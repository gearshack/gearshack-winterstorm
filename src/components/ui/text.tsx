import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { usePalette } from '@/theme/use-theme';
import { typeScale, type Palette, type TextVariant } from '@/theme/tokens';

export type TextTone = 'heading' | 'body' | 'muted' | 'primary' | 'onPrimary' | 'destructive' | 'accent';

const toneColor: Record<TextTone, keyof Palette> = {
  heading: 'text',
  body: 'textBody',
  muted: 'textMuted',
  primary: 'primary',
  onPrimary: 'onPrimary',
  destructive: 'destructive',
  accent: 'accent',
};

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  tone?: TextTone;
}

/** Text mit den Schriftstilen aus DESIGN.md. Überschriften nutzen Fraunces, Fließtext Geist. */
export function Text({ variant = 'body', tone, style, ...props }: TextProps) {
  const palette = usePalette();
  const isHeading = variant === 'displayLg' || variant === 'displayMd' || variant === 'heading';
  const resolvedTone = tone ?? (isHeading ? 'heading' : 'body');

  return (
    <RNText
      accessibilityRole={isHeading ? 'header' : undefined}
      {...props}
      style={[typeScale[variant], { color: palette[toneColor[resolvedTone]] }, style]}
    />
  );
}
