import { fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import GearDetailScreen from '@/app/(app)/inventory/[id]';
import * as routerMock from '@/test/expo-router-mock';
import { gearItem } from '@/test/gear-fixtures';
import { renderScreen } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));

let mockItem: ReturnType<typeof gearItem> | null = null;
const mockDelete = jest.fn();
const mockToggle = jest.fn();

jest.mock('@/features/inventory/queries', () => ({
  useGearItem: () => ({ data: mockItem, isLoading: false }),
  useDeleteGearItem: () => ({ mutate: mockDelete }),
  useToggleFavourite: () => ({ mutate: mockToggle }),
}));
jest.mock('@/features/profile/queries', () => ({ usePreferences: () => ({ weightUnit: 'g', currency: 'EUR' }) }));
jest.mock('@/features/categories/queries', () => {
  const { buildCategoryIndex, parseCategories } = jest.requireActual('@/features/categories');
  const index = buildCategoryIndex(
    parseCategories([
      { id: 'shelter', parent_id: null, level: 1, label: 'Shelter', slug: 's', i18n: { en: 'Shelter' } },
      { id: 'tents', parent_id: 'shelter', level: 2, label: 'Tents', slug: 't', i18n: { en: 'Tents' } },
    ]),
  );
  return { useCategoryIndex: () => ({ isLoading: false, index }) };
});

beforeEach(() => {
  jest.clearAllMocks();
  routerMock.params.current = { id: 'g1' };
  mockItem = gearItem({
    name: 'Hornet 2P',
    brand: 'NEMO',
    quantity: 2,
    weight_grams: 850,
    price_paid: 399.9,
    currency: 'EUR',
    purchase_date: '2026-03-01',
    notes: 'Zeltstangen prüfen',
    subcategory_id: 'tents',
    category_id: 'shelter',
  });
});

describe('GearDetailScreen', () => {
  it('zeigt Kerndaten, Gesamtgewicht, Kategoriepfad, Kauf und Notizen', async () => {
    await renderScreen(<GearDetailScreen />);
    expect(screen.getByText('Hornet 2P')).toBeTruthy();
    expect(screen.getByText('NEMO')).toBeTruthy();
    expect(screen.getByText('850 g')).toBeTruthy();
    expect(screen.getByText('1.7 kg')).toBeTruthy(); // 2 × 850 g
    expect(screen.getByText('Shelter › Tents')).toBeTruthy();
    expect(screen.getByText('€399.90')).toBeTruthy();
    expect(screen.getByText('Zeltstangen prüfen')).toBeTruthy();
  });

  it('lässt leere Abschnitte weg', async () => {
    mockItem = gearItem({ notes: null, price_paid: null, purchase_date: null });
    await renderScreen(<GearDetailScreen />);
    expect(screen.queryByText('Purchase')).toBeNull();
    expect(screen.queryByText('Notes')).toBeNull();
  });

  it('fragt vor dem Löschen nach und löscht erst nach Bestätigung', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderScreen(<GearDetailScreen />);

    await fireEvent.press(screen.getByLabelText('Delete gear'));
    expect(mockDelete).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledTimes(1);

    const [title, , buttons] = alert.mock.calls[0];
    expect(title).toBe('Delete “Hornet 2P”?');
    const confirm = buttons?.find((button) => button.style === 'destructive');
    confirm?.onPress?.();
    expect(mockDelete).toHaveBeenCalledWith('g1', expect.any(Object));
  });

  it('geht nach erfolgreichem Löschen zurück', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockDelete.mockImplementation((_id, callbacks) => callbacks.onSuccess());
    await renderScreen(<GearDetailScreen />);

    await fireEvent.press(screen.getByLabelText('Delete gear'));
    alert.mock.calls[0][2]?.find((button) => button.style === 'destructive')?.onPress?.();
    expect(routerMock.router.back).toHaveBeenCalled();
  });

  it('öffnet das Formular zum Bearbeiten mit der ID', async () => {
    await renderScreen(<GearDetailScreen />);
    await fireEvent.press(screen.getByLabelText('Edit'));
    expect(routerMock.router.push).toHaveBeenCalledWith({ pathname: '/inventory/form', params: { id: 'g1' } });
  });

  it('zeigt einen Hinweis, wenn das Teil nicht (mehr) existiert', async () => {
    mockItem = null;
    await renderScreen(<GearDetailScreen />);
    expect(screen.getByText('This gear no longer exists.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Back'));
    expect(routerMock.router.back).toHaveBeenCalled();
  });
});
