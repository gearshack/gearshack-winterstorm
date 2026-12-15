import { fireEvent, screen } from '@testing-library/react-native';

import InventoryScreen from '@/app/(app)/inventory/index';
import { renderScreen } from '@/test/render';

import { gearItem } from '@/test/gear-fixtures';

const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const Nothing = () => null;
  return {
    router: { push: (...args: unknown[]) => mockPush(...args) },
    Stack: Object.assign(Nothing, {
      Screen: Nothing,
      SearchBar: Nothing,
      Toolbar: Object.assign(Nothing, { Menu: Nothing, MenuAction: Nothing, Button: Nothing }),
    }),
  };
});

const mockToggle = jest.fn();
const mockRefetch = jest.fn();
let mockQuery: { data?: ReturnType<typeof gearItem>[]; isLoading: boolean; isError: boolean; isRefetching: boolean };

jest.mock('@/features/inventory/queries', () => ({
  useGearItems: () => ({ ...mockQuery, refetch: mockRefetch }),
  useToggleFavourite: () => ({ mutate: mockToggle }),
}));
jest.mock('@/features/profile/queries', () => ({ usePreferences: () => ({ weightUnit: 'g', currency: 'EUR' }) }));
jest.mock('@/features/categories/queries', () => {
  const { buildCategoryIndex, parseCategories } = jest.requireActual('@/features/categories');
  const index = buildCategoryIndex(
    parseCategories([
      { id: 'shelter', parent_id: null, level: 1, label: 'Shelter', slug: 's', i18n: { en: 'Shelter' } },
      { id: 'sleep', parent_id: null, level: 1, label: 'Sleep', slug: 'sl', i18n: { en: 'Sleep' } },
    ]),
  );
  return { useCategoryIndex: () => ({ isLoading: false, index }) };
});

const items = [
  gearItem({ id: 'a', name: 'Hornet 2P', weight_grams: 850, category_id: 'shelter', created_at: '2026-01-03T00:00:00Z' }),
  gearItem({ id: 'b', name: 'Quilt', brand: 'EE', weight_grams: 500, category_id: 'sleep', created_at: '2026-01-02T00:00:00Z' }),
  gearItem({ id: 'c', name: 'Zelt Wunsch', status: 'wishlist', weight_grams: 1200, category_id: 'shelter', created_at: '2026-01-01T00:00:00Z' }),
];

beforeEach(() => {
  jest.clearAllMocks();
  mockQuery = { data: items, isLoading: false, isError: false, isRefetching: false };
});

describe('InventoryScreen', () => {
  it('zeigt standardmäßig nur Besitz, mit Kennzahlen', async () => {
    await renderScreen(<InventoryScreen />);
    expect(screen.getByText('Hornet 2P')).toBeTruthy();
    expect(screen.getByText('Quilt')).toBeTruthy();
    expect(screen.queryByText('Zelt Wunsch')).toBeNull();
    // 850 g + 500 g
    expect(screen.getByText('1.35 kg')).toBeTruthy();
  });

  it('wechselt über die Chips auf Wunschliste und alle Status', async () => {
    await renderScreen(<InventoryScreen />);

    await fireEvent.press(screen.getByLabelText('Wishlist'));
    expect(screen.getByText('Zelt Wunsch')).toBeTruthy();
    expect(screen.queryByText('Quilt')).toBeNull();

    await fireEvent.press(screen.getByLabelText('All'));
    expect(screen.getByText('Quilt')).toBeTruthy();
    expect(screen.getByText('Zelt Wunsch')).toBeTruthy();
  });

  it('filtert nach Hauptkategorie', async () => {
    await renderScreen(<InventoryScreen />);
    await fireEvent.press(screen.getByLabelText('Sleep'));
    expect(screen.getByText('Quilt')).toBeTruthy();
    expect(screen.queryByText('Hornet 2P')).toBeNull();
  });

  it('öffnet ein Teil und schaltet Favoriten um', async () => {
    await renderScreen(<InventoryScreen />);
    await fireEvent.press(screen.getByTestId('gear-row-a'));
    expect(mockPush).toHaveBeenCalledWith('/inventory/a');

    await fireEvent.press(screen.getByTestId('gear-favourite-a'));
    expect(mockToggle).toHaveBeenCalledWith({ id: 'a', isFavourite: true });
  });

  it('zeigt bei leerem Inventar den Einstieg zum Hinzufügen', async () => {
    mockQuery = { data: [], isLoading: false, isError: false, isRefetching: false };
    await renderScreen(<InventoryScreen />);
    expect(screen.getByText('Your pack is empty')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Add gear'));
    expect(mockPush).toHaveBeenCalledWith('/inventory/form');
  });

  it('zeigt bei Filtern ohne Treffer einen Hinweis mit Zurücksetzen', async () => {
    mockQuery = { data: [items[2]], isLoading: false, isError: false, isRefetching: false };
    await renderScreen(<InventoryScreen />);
    expect(screen.getByText('No matching gear')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Clear filters'));
    expect(screen.getByText('Zelt Wunsch')).toBeTruthy();
  });

  it('zeigt Ladefehler mit erneutem Versuch, ohne Daten zu verlieren, wenn schon welche da sind', async () => {
    mockQuery = { data: undefined, isLoading: false, isError: true, isRefetching: false };
    await renderScreen(<InventoryScreen />);
    expect(screen.getByText("Couldn't load your gear")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Try again'));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('behält die Liste, wenn eine Aktualisierung scheitert', async () => {
    mockQuery = { data: items, isLoading: false, isError: true, isRefetching: false };
    await renderScreen(<InventoryScreen />);
    expect(screen.getByText('Hornet 2P')).toBeTruthy();
    expect(screen.queryByText("Couldn't load your gear")).toBeNull();
  });
});
