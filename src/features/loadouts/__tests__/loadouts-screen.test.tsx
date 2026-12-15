import { fireEvent, screen } from '@testing-library/react-native';

import LoadoutsScreen from '@/app/(app)/loadouts/index';
import * as routerMock from '@/test/expo-router-mock';
import { gearItem } from '@/test/gear-fixtures';
import { loadout, loadoutItem } from '@/test/loadout-fixtures';
import { renderScreen } from '@/test/render';

import { resolveEntries, summarizeWeights } from '../loadout-weight';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));

const mockRefetch = jest.fn();
let mockQuery: { data?: ReturnType<typeof loadout>[]; isLoading: boolean; isError: boolean; isRefetching: boolean };

const mockGear = new Map([
  ['tent', gearItem({ id: 'tent', name: 'Hornet 2P', weight_grams: 850 })],
  ['jacket', gearItem({ id: 'jacket', name: 'Jacke', weight_grams: 300 })],
]);

jest.mock('@/features/loadouts/queries', () => {
  const { resolveEntries: resolve, summarizeWeights: summarize } = jest.requireActual('@/features/loadouts/loadout-weight');
  return {
    useLoadouts: () => ({ ...mockQuery, refetch: mockRefetch }),
    useLoadoutWeights: (loadouts: ReturnType<typeof loadout>[] | undefined) => ({
      isLoading: false,
      weights: new Map((loadouts ?? []).map((l) => [l.id, summarize(resolve(l.items, mockGear))])),
    }),
    useActivityTypes: () => ({ data: [{ slug: 'paddle', nameEn: 'Paddle boarding', nameDe: 'Stand-up-Paddling', displayOrder: 99 }] }),
  };
});
jest.mock('@/features/profile/queries', () => ({ usePreferences: () => ({ weightUnit: 'g', currency: 'EUR' }) }));

const alpen = loadout(
  { id: 'a', name: 'Alpen im August', activity_types: ['hiking', 'paddle'], seasons: ['summer'], trip_date: '2026-08-01', created_at: '2026-02-01T00:00:00Z' },
  [
    loadoutItem({ id: 'i1', loadout_id: 'a', gear_item_id: 'tent' }),
    loadoutItem({ id: 'i2', loadout_id: 'a', gear_item_id: 'jacket', is_worn: true }),
  ],
);
const norwegen = loadout({ id: 'b', name: 'Norwegen', created_at: '2026-01-01T00:00:00Z' }, []);

beforeEach(() => {
  jest.clearAllMocks();
  mockQuery = { data: [alpen, norwegen], isLoading: false, isError: false, isRefetching: false };
});

describe('LoadoutsScreen', () => {
  it('zeigt Packlisten mit Aktivitäten, Jahreszeit, Datum und Gewichten', async () => {
    await renderScreen(<LoadoutsScreen />);

    expect(screen.getByText('Alpen im August')).toBeTruthy();
    expect(screen.getByText('Norwegen')).toBeTruthy();
    // bekannte Aktivität übersetzt, neue Aktivität mit dem Namen aus der Datenbank
    expect(screen.getByText('Hiking · Paddle boarding · Summer')).toBeTruthy();
    expect(screen.getByText('Items: 2 · Base: 850 g · Total: 1.15 kg')).toBeTruthy();
    expect(screen.getByText('Items: 0 · Base: 0 g · Total: 0 g')).toBeTruthy();
  });

  it('öffnet eine Packliste', async () => {
    await renderScreen(<LoadoutsScreen />);
    await fireEvent.press(screen.getByTestId('loadout-row-a'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/loadouts/a');
  });

  it('zeigt bei fehlenden Packlisten einen Einstieg zum Anlegen', async () => {
    mockQuery = { data: [], isLoading: false, isError: false, isRefetching: false };
    await renderScreen(<LoadoutsScreen />);
    expect(screen.getByText('No loadouts yet')).toBeTruthy();
    await fireEvent.press(screen.getByText('Create loadout'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/loadouts/form');
  });

  it('meldet einen Ladefehler mit Wiederholen', async () => {
    mockQuery = { data: undefined, isLoading: false, isError: true, isRefetching: false };
    await renderScreen(<LoadoutsScreen />);
    expect(screen.getByText("Couldn't load your loadouts")).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('zeigt beim Laden Platzhalter statt einer leeren Liste', async () => {
    mockQuery = { data: undefined, isLoading: true, isError: false, isRefetching: false };
    await renderScreen(<LoadoutsScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
    expect(screen.queryByText('No loadouts yet')).toBeNull();
  });
});

// Die Gewichtsrechnung ist in loadout-weight.test.ts abgesichert; hier nur, dass der Test dieselben Zahlen nutzt.
it('Testdaten stimmen mit der Rechenlogik überein', () => {
  expect(summarizeWeights(resolveEntries(alpen.items, mockGear)).baseGrams).toBe(850);
});
