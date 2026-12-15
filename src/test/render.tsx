import { render, type RenderOptions } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import i18n from '@/i18n';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/** Der Rahmen von `renderScreen` für Tests, die mit `rerender` denselben Baum aktualisieren wollen (sonst würde der Zustand verloren gehen). */
export function withScreenProviders(ui: ReactElement) {
  return <SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>;
}

/** Rendert mit Englisch als Sprache und festen Safe-Area-Werten, damit Tests unabhängig vom Gerät stabil bleiben. */
export function renderScreen(ui: ReactElement, options?: RenderOptions) {
  void i18n.changeLanguage('en');
  return render(withScreenProviders(ui), options);
}
