import { fireEvent, screen } from '@testing-library/react-native';

import { renderScreen } from '@/test/render';

import { GearRow } from '../components/gear-row';
import { gearItem } from '@/test/gear-fixtures';

const baseProps = { weightUnit: 'g' as const, locale: 'en', onPress: jest.fn(), onToggleFavourite: jest.fn() };

beforeEach(() => jest.clearAllMocks());

describe('GearRow', () => {
  it('zeigt Name, Marke, Gewicht und Kategorie', async () => {
    await renderScreen(<GearRow {...baseProps} item={gearItem()} categoryLabel="Tents" />);
    expect(screen.getByText('Hornet 2P')).toBeTruthy();
    expect(screen.getByText('NEMO')).toBeTruthy();
    expect(screen.getByText('850 g · Tents')).toBeTruthy();
  });

  it('zeigt die Stückzahl ab 2 und den Status außer "Im Besitz"', async () => {
    await renderScreen(<GearRow {...baseProps} item={gearItem({ quantity: 3, status: 'wishlist' })} />);
    expect(screen.getByText('850 g · ×3')).toBeTruthy();
    expect(screen.getByText('Wishlist')).toBeTruthy();
  });

  it('lässt fehlendes Gewicht weg statt einen Strich zu zeigen', async () => {
    await renderScreen(<GearRow {...baseProps} item={gearItem({ weight_grams: null })} />);
    expect(screen.queryByText(/–/)).toBeNull();
  });

  it('öffnet das Teil per Tipp und schaltet den Favoriten getrennt um', async () => {
    const item = gearItem();
    await renderScreen(<GearRow {...baseProps} item={item} />);

    await fireEvent.press(screen.getByTestId('gear-row-g1'));
    expect(baseProps.onPress).toHaveBeenCalledWith(item);
    expect(baseProps.onToggleFavourite).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('gear-favourite-g1'));
    expect(baseProps.onToggleFavourite).toHaveBeenCalledWith(item);
  });

  it('beschriftet die Favoriten-Schaltfläche je nach Zustand', async () => {
    const { rerender } = await renderScreen(<GearRow {...baseProps} item={gearItem()} />);
    expect(screen.getByLabelText('Add to favourites')).toBeTruthy();
    await rerender(<GearRow {...baseProps} item={gearItem({ is_favourite: true })} />);
    expect(screen.getByLabelText('Remove from favourites')).toBeTruthy();
  });

  it('fasst die Zeile für VoiceOver zusammen', async () => {
    await renderScreen(<GearRow {...baseProps} item={gearItem()} categoryLabel="Tents" />);
    expect(screen.getByLabelText('Hornet 2P, NEMO, 850 g · Tents')).toBeTruthy();
  });
});
