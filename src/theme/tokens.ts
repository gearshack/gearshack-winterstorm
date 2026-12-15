/**
 * Design-Tokens "Topographic Journal" aus DESIGN.md der Web-App.
 *
 * Die OKLCH-Werte der Web-App sind hier als sRGB-Hex abgelegt (React Native
 * kann kein OKLCH). Light-Werte stammen 1:1 aus dem sRGB-Fallback in
 * app/globals.css, Dark-Werte sind aus den OKLCH-Werten der .dark-Klasse
 * umgerechnet.
 */

export interface Palette {
  background: string;
  surface: string; // Karten, Panels
  surfaceMuted: string; // gedämpfte Flächen, Hover
  border: string;
  text: string; // Überschriften
  textBody: string;
  textMuted: string;
  primary: string; // Forest
  primaryPressed: string;
  onPrimary: string;
  primaryTint: string;
  accent: string; // Ember (Premium, Highlights; nie destruktiv)
  accentTint: string;
  destructive: string;
  inputBackground: string;
}

export const lightPalette: Palette = {
  background: '#fdfaf4', // Paper-50
  surface: '#f6f1e7', // Paper-100
  surfaceMuted: '#ede5d8', // Paper-200
  border: '#dfd4c5', // Paper-300
  text: '#201c17', // Ink-900
  textBody: '#403c37', // Ink-700
  textMuted: '#66635e', // Ink-500
  primary: '#46764e', // Forest-500
  primaryPressed: '#2a5234', // Forest-700
  onPrimary: '#fdfaf4',
  primaryTint: '#ddeddf', // Forest-100
  accent: '#d76e2f', // Ember-500
  accentTint: '#fee2cf', // Ember-100
  destructive: '#e7000b',
  inputBackground: '#fdfaf4',
};

export const darkPalette: Palette = {
  background: '#010502',
  surface: '#151d18',
  surfaceMuted: '#232b26',
  border: '#333e36',
  text: '#e7e4dd',
  textBody: '#e7e4dd',
  textMuted: '#948f82',
  primary: '#49a46e',
  primaryPressed: '#5bb57f',
  onPrimary: '#050e08',
  primaryTint: '#232b26',
  accent: '#e87e42',
  accentTint: '#3e281b',
  destructive: '#ff6467',
  inputBackground: '#151d18',
};

/** Abstände in dp: 4er-Raster mit 8er-Rhythmus (DESIGN.md "Spacing"). */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

/** Ecken-Radien (DESIGN.md "Layout"). */
export const radius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
} as const;

/** Schriftfamilien. Namen entsprechen den in useAppFonts() geladenen Fonts. */
export const fontFamily = {
  display: 'Fraunces_600SemiBold',
  sans: 'Geist_400Regular',
  sansMedium: 'Geist_500Medium',
  sansSemiBold: 'Geist_600SemiBold',
  mono: 'GeistMono_400Regular',
} as const;

export type TextVariant =
  | 'displayLg'
  | 'displayMd'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodySm'
  | 'caption'
  | 'overline'
  | 'monoData';

interface TextStyleSpec {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  textTransform?: 'uppercase';
}

const spec = (
  family: string,
  size: number,
  leading: number,
  trackingEm: number,
  extra?: Pick<TextStyleSpec, 'textTransform'>,
): TextStyleSpec => ({
  fontFamily: family,
  fontSize: size,
  lineHeight: Math.round(size * leading * 100) / 100,
  letterSpacing: Math.round(size * trackingEm * 100) / 100,
  ...extra,
});

/** Typo-Skala (Mobile-Werte) aus DESIGN.md "Type scale". */
export const typeScale: Record<TextVariant, TextStyleSpec> = {
  displayLg: spec(fontFamily.display, 30, 1.08, -0.02),
  displayMd: spec(fontFamily.display, 26, 1.15, -0.01),
  heading: spec(fontFamily.display, 20, 1.25, -0.01),
  subheading: spec(fontFamily.sansSemiBold, 16, 1.4, 0),
  body: spec(fontFamily.sans, 15, 1.55, 0),
  bodySm: spec(fontFamily.sans, 14, 1.5, 0),
  caption: spec(fontFamily.sans, 13, 1.45, 0.01),
  overline: spec(fontFamily.sansSemiBold, 12, 1.4, 0.08, { textTransform: 'uppercase' }),
  monoData: spec(fontFamily.mono, 13, 1.4, 0),
};
