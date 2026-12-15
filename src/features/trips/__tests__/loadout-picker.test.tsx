import { fireEvent, screen } from '@testing-library/react-native';

import { loadout } from '@/test/loadout-fixtures';
import { renderScreen } from '@/test/render';

import type { LoadoutWeights } from '@/features/loadouts/loadout-weight';

import { LoadoutPicker } from '../components/loadout-picker';

const weights = new Map<string, LoadoutWeights>([
  ['l1', { entries: 12, pieces: 14, baseGrams: 4200, wornGrams: 800, consumableGrams: 600, totalGrams: 5600, luxuryGrams: 0, withoutWeight: 0 }],
]);

function setup(overrides: Partial<React.ComponentProps<typeof LoadoutPicker>> = {}) {
  const onSelect = jest.fn();
  const onClose = jest.fn();
  const props = {
    visible: true,
    loadouts: [loadout({ id: 'l2', name: 'Norwegen' }), loadout({ id: 'l1', name: 'Alpen' })],
    weights,
    selectedId: null as string | null,
    weightUnit: 'g' as const,
    locale: 'en',
    onSelect,
    onClose,
    ...overrides,
  };
  return { onSelect, onClose, props };
}

describe('LoadoutPicker', () => {
  it('bietet "keine Packliste" und alle Packlisten alphabetisch mit Teilezahl und Basisgewicht an', async () => {
    const { props } = setup();
    await renderScreen(<LoadoutPicker {...props} />);

    expect(screen.getByText('No loadout')).toBeTruthy();
    expect(screen.getByText('Items: 12 · Base: 4.2 kg')).toBeTruthy();
    const order = screen.getAllByTestId(/^loadout-option-/).map((option) => option.props.testID);
    expect(order).toEqual(['loadout-option-none', 'loadout-option-l1', 'loadout-option-l2']);
  });

  it('markiert die gewählte Packliste', async () => {
    const { props } = setup({ selectedId: 'l1' });
    await renderScreen(<LoadoutPicker {...props} />);
    expect(screen.getByTestId('loadout-option-l1').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('loadout-option-none').props.accessibilityState).toMatchObject({ selected: false });
  });

  it('meldet die Wahl, auch "keine"', async () => {
    const { props, onSelect } = setup({ selectedId: 'l1' });
    await renderScreen(<LoadoutPicker {...props} />);
    await fireEvent.press(screen.getByTestId('loadout-option-l2'));
    expect(onSelect).toHaveBeenLastCalledWith('l2');
    await fireEvent.press(screen.getByTestId('loadout-option-none'));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it('schließt über die Schaltfläche', async () => {
    const { props, onClose } = setup();
    await renderScreen(<LoadoutPicker {...props} />);
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalled();
  });

  it('erklärt, wenn es noch keine Packlisten gibt', async () => {
    const { props } = setup({ loadouts: [] });
    await renderScreen(<LoadoutPicker {...props} />);
    expect(screen.getByText('No loadouts yet')).toBeTruthy();
    expect(screen.getByText('No loadout')).toBeTruthy();
  });
});
