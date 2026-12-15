import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold';
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono/400Regular';
import { useFonts } from 'expo-font';

/**
 * Schriften aus DESIGN.md: Fraunces (Überschriften), Geist (Oberfläche), Geist Mono (Zahlen).
 * Einzelne Schnitte statt des ganzen Pakets importieren, damit nur diese Dateien ins Bundle kommen.
 * Die Schlüssel müssen den Namen in src/theme/tokens.ts (fontFamily) entsprechen.
 */
export function useAppFonts() {
  return useFonts({
    Fraunces_600SemiBold,
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    GeistMono_400Regular,
  });
}
