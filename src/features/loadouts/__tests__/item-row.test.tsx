import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '@/test/render';
import { referenceItem } from '@/test/vip-fixtures';

import { ItemRow } from '../components/item-row';
import { resolveEntries } from '../loadout-weight';

const [entry] = resolveEntries([referenceItem({ id: 'i1', quantity: 2 })], new Map());

describe('ItemRow', () => {
  it('ist mit Aktion ein Knopf mit Hinweis und löst sie aus', async () => {
    const onPress = jest.fn();
    await renderScreen(<ItemRow item={entry} weightUnit="g" locale="en" onPress={onPress} />);
    const row = screen.getByTestId('loadout-item-i1');
    expect(row.props.accessibilityRole).toBe('button');
    expect(row.props.accessibilityHint).toBe('Opens the settings for this item');
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalledWith(entry);
  });

  it('ist ohne Aktion reine Anzeige: weder Knopf noch Hinweis, nicht bedienbar', async () => {
    await renderScreen(<ItemRow item={entry} weightUnit="g" locale="en" />);
    const row = screen.getByTestId('loadout-item-i1');
    expect(row.props.accessibilityRole).toBeUndefined();
    expect(row.props.accessibilityHint).toBeUndefined();
    expect(row.props.accessibilityState?.disabled).toBe(true);
    // Name, Stückzahl und Gewicht bleiben für Screenreader im Label.
    expect(row.props.accessibilityLabel).toBe('Zpacks Duplex, Zpacks, ×2, 1.08 kg');
  });
});
