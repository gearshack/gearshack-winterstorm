import { fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import LoadoutDetailScreen from '@/app/(app)/loadouts/[id]';
import * as routerMock from '@/test/expo-router-mock';
import { gearItem } from '@/test/gear-fixtures';
import { loadout, loadoutItem } from '@/test/loadout-fixtures';
import { renderScreen } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));

const mockAdd = jest.fn();
const mockUpdate = jest.fn();
const mockRemoveItem = jest.fn();
const mockDelete = jest.fn();
const mockDuplicate = jest.fn();
let mockLoadout: ReturnType<typeof loadout> | null = null;

const mockGearList = [
  gearItem({ id: 'tent', name: 'Hornet 2P', brand: 'NEMO', weight_grams: 850, category_id: 'shelter' }),
  gearItem({ id: 'jacket', name: 'Regenjacke', weight_grams: 300, category_id: 'clothing' }),
  gearItem({ id: 'quilt', name: 'Quilt', weight_grams: 500, category_id: 'sleep' }),
];

jest.mock('@/features/inventory/queries', () => ({ useGearItems: () => ({ data: mockGearList, isLoading: false }) }));
jest.mock('@/features/loadouts/queries', () => ({
  useLoadout: () => ({ data: mockLoadout, isLoading: false }),
  useGearById: () => ({ gearById: new Map(mockGearList.map((item) => [item.id, item])), isLoading: false }),
  useAddLoadoutItems: () => ({ mutate: mockAdd, isPending: false }),
  useUpdateLoadoutItem: () => ({ mutate: mockUpdate }),
  useRemoveLoadoutItem: () => ({ mutate: mockRemoveItem }),
  useDeleteLoadout: () => ({ mutate: mockDelete }),
  useDuplicateLoadout: () => ({ mutate: mockDuplicate }),
  useActivityTypes: () => ({ data: [] }),
}));
let mockTripsEnabled = true;
jest.mock('@/features/flags/queries', () => ({ useFeatureFlag: () => ({ enabled: mockTripsEnabled, isLoading: false }) }));
jest.mock('@/features/profile/queries', () => ({ usePreferences: () => ({ weightUnit: 'g', currency: 'EUR' }) }));
jest.mock('@/features/categories/queries', () => {
  const { buildCategoryIndex, parseCategories } = jest.requireActual('@/features/categories');
  const index = buildCategoryIndex(
    parseCategories([
      { id: 'shelter', parent_id: null, level: 1, label: 'Shelter', slug: 's', i18n: { en: 'Shelter' } },
      { id: 'sleep', parent_id: null, level: 1, label: 'Sleep', slug: 'sl', i18n: { en: 'Sleep' } },
      { id: 'clothing', parent_id: null, level: 1, label: 'Clothing', slug: 'c', i18n: { en: 'Clothing' } },
    ]),
  );
  return { useCategoryIndex: () => ({ isLoading: false, index }) };
});

beforeEach(() => {
  jest.clearAllMocks();
  routerMock.params.current = { id: 'l1' };
  mockTripsEnabled = true;
  mockLoadout = loadout(
    { name: 'Alpen im August', description: 'Hüttentour', activity_types: ['hiking'], seasons: ['summer'], trip_date: '2026-08-01' },
    [
      loadoutItem({ id: 'i1', gear_item_id: 'tent' }),
      loadoutItem({ id: 'i2', gear_item_id: 'jacket', is_worn: true, quantity: 2 }),
    ],
  );
});

describe('LoadoutDetailScreen', () => {
  it('zeigt Titel, Beschreibung, Gewichtsübersicht und gruppierte Einträge', async () => {
    await renderScreen(<LoadoutDetailScreen />);

    expect(screen.getByText('Alpen im August')).toBeTruthy();
    expect(screen.getByText('Hüttentour')).toBeTruthy();
    expect(screen.getByText('Hiking')).toBeTruthy();
    expect(screen.getByText('Summer')).toBeTruthy();

    // 850 g Zelt + 2 × 300 g Jacke (getragen) = 1450 g gesamt, Basis 850 g
    const summary = screen.getByTestId('weight-summary');
    expect(summary.props.accessibilityLabel).toContain('Base weight: 850 g');
    expect(summary.props.accessibilityLabel).toContain('Worn: 600 g');
    expect(summary.props.accessibilityLabel).toContain('Total: 1.45 kg');

    expect(screen.getByText('Shelter')).toBeTruthy();
    expect(screen.getByText('Clothing')).toBeTruthy();
    expect(screen.getByText('Hornet 2P')).toBeTruthy();
    expect(screen.getByText('Regenjacke')).toBeTruthy();
  });

  it('öffnet die Teil-Einstellungen und ändert Stückzahl und Schalter', async () => {
    await renderScreen(<LoadoutDetailScreen />);
    await fireEvent.press(screen.getByTestId('loadout-item-i1'));

    expect(screen.getByTestId('item-sheet')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('item-quantity-increase'));
    expect(mockUpdate).toHaveBeenCalledWith({ item: expect.objectContaining({ id: 'i1' }), changes: { quantity: 2 } }, expect.any(Object));

    await fireEvent(screen.getByTestId('item-consumable'), 'valueChange', true);
    expect(mockUpdate).toHaveBeenLastCalledWith({ item: expect.objectContaining({ id: 'i1' }), changes: { isConsumable: true } }, expect.any(Object));
  });

  it('entfernt ein Teil aus der Packliste', async () => {
    await renderScreen(<LoadoutDetailScreen />);
    await fireEvent.press(screen.getByTestId('loadout-item-i1'));
    await fireEvent.press(screen.getByTestId('item-remove'));
    expect(mockRemoveItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'i1' }), expect.any(Object));
  });

  it('springt von einem verknüpften Teil zum Inventar', async () => {
    await renderScreen(<LoadoutDetailScreen />);
    await fireEvent.press(screen.getByTestId('loadout-item-i1'));
    await fireEvent.press(screen.getByText('Show in inventory'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/inventory/tent');
  });

  it('bietet nur Inventarteile an, die noch nicht in der Packliste stehen', async () => {
    await renderScreen(<LoadoutDetailScreen />);
    await fireEvent.press(screen.getAllByLabelText('Add gear')[0]);

    expect(screen.getByTestId('picker-item-quilt')).toBeTruthy();
    expect(screen.queryByTestId('picker-item-tent')).toBeNull();
    expect(screen.queryByTestId('picker-item-jacket')).toBeNull();

    await fireEvent.press(screen.getByTestId('picker-item-quilt'));
    await fireEvent.press(screen.getByTestId('picker-confirm'));
    expect(mockAdd).toHaveBeenCalledWith({ loadout: mockLoadout, gearItemIds: ['quilt'] }, expect.any(Object));
  });

  it('zeigt für eine leere Packliste einen Einstieg zum Hinzufügen', async () => {
    mockLoadout = loadout({ name: 'Leer' }, []);
    await renderScreen(<LoadoutDetailScreen />);
    expect(screen.getByText('This loadout is empty')).toBeTruthy();
    expect(screen.getByTestId('weight-summary').props.accessibilityLabel).toContain('Base weight: 0 g');
  });

  it('plant eine Tour mit dieser Packliste, solange Touren freigeschaltet sind', async () => {
    await renderScreen(<LoadoutDetailScreen />);
    await fireEvent.press(screen.getByLabelText('Plan a trip'));
    expect(routerMock.router.push).toHaveBeenCalledWith({ pathname: '/trips/form', params: { loadoutId: 'l1' } });
  });

  it('bietet keine Tourplanung an, wenn Touren für den Nutzer aus sind', async () => {
    mockTripsEnabled = false;
    await renderScreen(<LoadoutDetailScreen />);
    expect(screen.queryByLabelText('Plan a trip')).toBeNull();
  });

  it('fragt vor dem Löschen nach und löscht erst nach Bestätigung', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderScreen(<LoadoutDetailScreen />);

    await fireEvent.press(screen.getByLabelText('Delete'));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(mockDelete).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0][2] ?? [];
    buttons.find((button) => button.style === 'destructive')?.onPress?.();
    expect(mockDelete).toHaveBeenCalledWith('l1', expect.any(Object));
    alert.mockRestore();
  });

  it('dupliziert mit Kopie-Namen und öffnet die Kopie', async () => {
    await renderScreen(<LoadoutDetailScreen />);
    await fireEvent.press(screen.getByLabelText('Duplicate'));
    expect(mockDuplicate).toHaveBeenCalledWith({ source: mockLoadout, name: 'Alpen im August (copy)' }, expect.any(Object));

    mockDuplicate.mock.calls[0][1].onSuccess({ id: 'neu' });
    expect(routerMock.router.push).toHaveBeenCalledWith('/loadouts/neu');
  });

  it('meldet eine unbekannte Packliste', async () => {
    mockLoadout = null;
    await renderScreen(<LoadoutDetailScreen />);
    expect(screen.getByText('Loadout not found')).toBeTruthy();
  });

  it('zeigt ein Teil, das nicht mehr im Inventar steht, mit Hinweis statt abzustürzen', async () => {
    mockLoadout = loadout({}, [loadoutItem({ id: 'x', gear_item_id: 'geloescht' })]);
    await renderScreen(<LoadoutDetailScreen />);
    expect(screen.getByText('Gear no longer in your inventory')).toBeTruthy();
  });
});
