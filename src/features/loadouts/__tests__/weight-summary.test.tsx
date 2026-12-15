import { screen } from '@testing-library/react-native';

import { renderScreen } from '@/test/render';

import { WeightSummary } from '../components/weight-summary';
import type { LoadoutWeights } from '../loadout-weight';

const weights = (overrides: Partial<LoadoutWeights> = {}): LoadoutWeights => ({
  totalGrams: 7200,
  baseGrams: 4000,
  wornGrams: 1200,
  consumableGrams: 2000,
  luxuryGrams: 0,
  entries: 12,
  pieces: 14,
  withoutWeight: 0,
  ...overrides,
});

describe('WeightSummary', () => {
  it('zeigt Basisgewicht, Gewichtsklasse und alle Summen', async () => {
    await renderScreen(<WeightSummary weights={weights()} weightUnit="g" locale="en" />);

    expect(screen.getAllByText('4 kg').length).toBeGreaterThan(0);
    expect(screen.getByText('Ultralight')).toBeTruthy();
    expect(screen.getByText('1.2 kg')).toBeTruthy();
    expect(screen.getByText('2 kg')).toBeTruthy();
    expect(screen.getByText('7.2 kg')).toBeTruthy();
    expect(screen.getByTestId('weight-summary').props.accessibilityLabel).toBe(
      'Base weight: 4 kg, Ultralight. Base weight: 4 kg, Worn: 1.2 kg, Consumable: 2 kg. Total: 7.2 kg',
    );
  });

  it('rechnet in die Einheit der Nutzereinstellung um', async () => {
    await renderScreen(<WeightSummary weights={weights({ baseGrams: 1000, totalGrams: 1000, wornGrams: 0, consumableGrams: 0 })} weightUnit="lb" locale="en" />);
    expect(screen.getAllByText('2.2 lb').length).toBeGreaterThan(0);
  });

  it('weist auf Luxus und fehlende Gewichte hin', async () => {
    await renderScreen(<WeightSummary weights={weights({ luxuryGrams: 450, withoutWeight: 3 })} weightUnit="g" locale="en" />);
    expect(screen.getByText('Luxury items (450 g) are included in the base weight.')).toBeTruthy();
    expect(screen.getByText('3 without weight, so all weights are minimums.')).toBeTruthy();
  });

  it('zeigt bei einer leeren Packliste keine Gewichtsklasse', async () => {
    await renderScreen(
      <WeightSummary
        weights={weights({ totalGrams: 0, baseGrams: 0, wornGrams: 0, consumableGrams: 0, entries: 0, pieces: 0 })}
        weightUnit="g"
        locale="en"
      />,
    );
    expect(screen.queryByText('Ultralight')).toBeNull();
  });
});
