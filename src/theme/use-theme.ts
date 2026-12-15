import { useColorScheme } from 'react-native';

import { darkPalette, lightPalette, type Palette } from './tokens';

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? darkPalette : lightPalette;
}
