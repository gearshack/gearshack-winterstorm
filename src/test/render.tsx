import { render, type RenderOptions } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import i18n from '@/i18n';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/** Rendert mit Englisch als Sprache und festen Safe-Area-Werten, damit Tests unabhängig vom Gerät stabil bleiben. */
export function renderScreen(ui: ReactElement, options?: RenderOptions) {
  void i18n.changeLanguage('en');
  return render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>, options);
}
