import { fireEvent, screen } from '@testing-library/react-native';

import GearFormScreen from '@/app/(app)/inventory/form';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';
import { gearItem } from '@/test/gear-fixtures';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));

const mockCreate = jest.fn();
const mockUpdate = jest.fn();
let mockExisting: ReturnType<typeof gearItem> | null = null;

jest.mock('@/features/inventory/queries', () => ({
  useGearItem: () => ({ data: mockExisting, isLoading: false }),
  useCreateGearItem: () => ({ mutate: mockCreate, isPending: false }),
  useUpdateGearItem: () => ({ mutate: mockUpdate, isPending: false }),
}));
jest.mock('@/features/profile/queries', () => ({ usePreferences: () => ({ weightUnit: 'oz', currency: 'EUR' }) }));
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
  mockExisting = null;
  routerMock.params.current = {};
});

describe('GearFormScreen (neu)', () => {
  it('zeigt Fehler und speichert nicht, solange der Name fehlt', async () => {
    await renderScreen(<GearFormScreen />);
    await fireEvent.press(screen.getByLabelText('Save'));

    expect(screen.getByText('Please enter a name.')).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('speichert gültige Eingaben mit Gewicht in Gramm und Kategorie-Spalten', async () => {
    await renderScreen(<GearFormScreen />);

    await fireEvent.changeText(screen.getByTestId('field-name'), '  Hornet 2P ');
    await fireEvent.changeText(screen.getByTestId('field-weight'), '30'); // oz, wegen Nutzereinstellung
    await fireEvent.press(screen.getByLabelText('Save'));

    expect(mockCreate).toHaveBeenCalledTimes(1);
    const [input] = mockCreate.mock.calls[0];
    expect(input).toMatchObject({
      name: 'Hornet 2P',
      weightGrams: 850,
      weightDisplayUnit: 'oz',
      quantity: 1,
      status: 'own',
      categoryId: null,
      subcategoryId: null,
      productTypeId: null,
    });
  });

  it('löscht Fehlermeldungen, sobald das Feld geändert wird', async () => {
    await renderScreen(<GearFormScreen />);
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText('Please enter a name.')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('field-name'), 'Quilt');
    expect(screen.queryByText('Please enter a name.')).toBeNull();
  });

  it('wählt eine Kategorie im Sheet und schreibt alle drei Spalten', async () => {
    await renderScreen(<GearFormScreen />);

    await fireEvent.press(screen.getByTestId('field-category'));
    await fireEvent.press(screen.getByText('Shelter'));
    await fireEvent.press(screen.getByText('Tents'));

    await fireEvent.changeText(screen.getByTestId('field-name'), 'Hornet');
    await fireEvent.press(screen.getByLabelText('Save'));

    expect(mockCreate.mock.calls[0][0]).toMatchObject({ categoryId: 'shelter', subcategoryId: 'tents', productTypeId: null });
  });
});

describe('GearFormScreen (bearbeiten)', () => {
  beforeEach(() => {
    mockExisting = gearItem({ id: 'e1', name: 'Alt', weight_grams: 907, category_id: 'shelter', subcategory_id: 'tents' });
    routerMock.params.current = { id: 'e1' };
  });

  it('füllt das Formular vor und fasst unveränderte Kategorien nicht an', async () => {
    await renderScreen(<GearFormScreen />);
    expect(screen.getByDisplayValue('Alt')).toBeTruthy();
    expect(screen.getByDisplayValue('31.99')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('field-name'), 'Neu');
    await fireEvent.press(screen.getByLabelText('Save'));

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const [{ id, changes }] = mockUpdate.mock.calls[0];
    expect(id).toBe('e1');
    expect(changes.name).toBe('Neu');
    expect(changes).not.toHaveProperty('categoryId');
    expect(changes).not.toHaveProperty('productTypeId');
  });

  it('behält das exakte Gewicht, wenn es nicht geändert wird (kein Rundungsdrift)', async () => {
    await renderScreen(<GearFormScreen />);
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockUpdate.mock.calls[0][0].changes.weightGrams).toBe(907);
  });
});
