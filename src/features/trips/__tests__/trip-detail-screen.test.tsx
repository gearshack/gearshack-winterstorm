import { fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import TripDetailScreen from '@/app/(app)/trips/[id]';
import { loadout as mockLoadoutFixture } from '@/test/loadout-fixtures';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';
import { daysFromToday, trip, tripGear } from '@/test/trip-fixtures';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));

const mockToggle = jest.fn();
const mockDelete = jest.fn();
const mockRefetchGear = jest.fn();
let mockTrip: ReturnType<typeof trip> | null = null;
let mockGear: { data?: ReturnType<typeof tripGear>[]; isLoading: boolean; isError: boolean };

jest.mock('@/features/trips/queries', () => ({
  useTrip: () => ({ data: mockTrip, isLoading: false }),
  useTripGear: () => ({ ...mockGear, refetch: mockRefetchGear }),
  useToggleTripGearUsed: () => ({ mutate: mockToggle }),
  useDeleteTrip: () => ({ mutate: mockDelete }),
}));
jest.mock('@/features/loadouts/queries', () => ({
  useLoadouts: () => ({ data: [mockLoadoutFixture({ id: 'l1', name: 'Alpen im August' })] }),
  useActivityTypes: () => ({ data: [] }),
}));
jest.mock('@/features/profile/queries', () => ({ usePreferences: () => ({ weightUnit: 'g', currency: 'EUR' }) }));

const gearList = [
  tripGear({ id: 'tent', snapshot_name: 'Hornet 2P', snapshot_brand: 'NEMO', snapshot_weight_grams: 850 }),
  tripGear({ id: 'jacket', snapshot_name: 'Daunenjacke', snapshot_weight_grams: 300, was_used: false }),
  tripGear({ id: 'cup', snapshot_name: 'Becher', snapshot_weight_grams: 40 }),
];

beforeEach(() => {
  jest.clearAllMocks();
  routerMock.params.current = { id: 't1' };
  mockTrip = trip({
    id: 't1',
    title: 'Kungsleden im August',
    description: 'Acht Tage im Norden',
    location: 'Abisko',
    start_date: '2026-08-10',
    end_date: '2026-08-17',
    activity_type: 'hiking',
    loadout_id: 'l1',
  });
  mockGear = { data: gearList, isLoading: false, isError: false };
});

describe('TripDetailScreen', () => {
  it('zeigt Titel, Zeitraum, Dauer, Ort, Aktivität und Beschreibung', async () => {
    await renderScreen(<TripDetailScreen />);
    expect(screen.getByText('Kungsleden im August')).toBeTruthy();
    expect(screen.getByText('Acht Tage im Norden')).toBeTruthy();
    expect(screen.getByText('Abisko')).toBeTruthy();
    expect(screen.getByText('Hiking')).toBeTruthy();
    expect(screen.getByText(/Aug 10, 2026 – Aug 17, 2026 · Days: 8/)).toBeTruthy();
  });

  it('wertet aus, wie viel genutzt wurde und wie viel Gewicht unnötig dabei war', async () => {
    await renderScreen(<TripDetailScreen />);
    expect(screen.getByText('2 of 3 used')).toBeTruthy();
    expect(screen.getByText('Not used: 300 g. You can leave that at home next time.')).toBeTruthy();
    expect(screen.getByLabelText(/2 of 3 used\. Carried: 1\.19 kg, Used: 890 g, Not used: 300 g/)).toBeTruthy();
  });

  it('listet die Ausrüstung mit Häkchen nach Gewicht', async () => {
    await renderScreen(<TripDetailScreen />);
    const rows = screen.getAllByTestId(/^trip-gear-/).map((row) => row.props.testID);
    expect(rows).toEqual(['trip-gear-tent', 'trip-gear-jacket', 'trip-gear-cup']);
    expect(screen.getByTestId('trip-gear-tent').props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId('trip-gear-jacket').props.accessibilityState).toMatchObject({ checked: false });
  });

  it('schaltet "genutzt" um', async () => {
    await renderScreen(<TripDetailScreen />);
    await fireEvent.press(screen.getByTestId('trip-gear-tent'));
    expect(mockToggle).toHaveBeenCalledWith({ trip: mockTrip, item: gearList[0], wasUsed: false }, expect.any(Object));

    await fireEvent.press(screen.getByTestId('trip-gear-jacket'));
    expect(mockToggle).toHaveBeenLastCalledWith({ trip: mockTrip, item: gearList[1], wasUsed: true }, expect.any(Object));
  });

  it('meldet, wenn das Umschalten nicht gespeichert werden konnte', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderScreen(<TripDetailScreen />);
    await fireEvent.press(screen.getByTestId('trip-gear-tent'));
    mockToggle.mock.calls[0][1].onError();
    expect(alert).toHaveBeenCalledWith('The change could not be saved. Please try again.');
    alert.mockRestore();
  });

  it('filtert nach genutzt und nicht genutzt', async () => {
    await renderScreen(<TripDetailScreen />);

    await fireEvent.press(screen.getByTestId('trip-filter-unused'));
    expect(screen.getAllByTestId(/^trip-gear-/).map((row) => row.props.testID)).toEqual(['trip-gear-jacket']);

    await fireEvent.press(screen.getByTestId('trip-filter-used'));
    expect(screen.getAllByTestId(/^trip-gear-/).map((row) => row.props.testID)).toEqual(['trip-gear-tent', 'trip-gear-cup']);

    await fireEvent.press(screen.getByTestId('trip-filter-all'));
    expect(screen.getAllByTestId(/^trip-gear-/)).toHaveLength(3);
  });

  it('erklärt einen leeren Filter', async () => {
    mockGear = { data: [tripGear({ id: 'tent' })], isLoading: false, isError: false };
    await renderScreen(<TripDetailScreen />);
    await fireEvent.press(screen.getByTestId('trip-filter-unused'));
    expect(screen.getByText('Everything was used. Nothing stayed in the pack.')).toBeTruthy();
  });

  it('verlinkt die Packliste, solange es sie gibt', async () => {
    await renderScreen(<TripDetailScreen />);
    await fireEvent.press(screen.getByTestId('trip-loadout-link'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/loadouts/l1');
  });

  it('weist darauf hin, wenn die Packliste gelöscht wurde, die Ausrüstung aber bleibt', async () => {
    mockTrip = trip({ id: 't1', loadout_id: null });
    await renderScreen(<TripDetailScreen />);
    expect(screen.queryByTestId('trip-loadout-link')).toBeNull();
    expect(screen.getByText('The loadout no longer exists. The gear record of the trip stays.')).toBeTruthy();
  });

  it('erklärt eine Tour ohne Ausrüstung', async () => {
    mockTrip = trip({ id: 't1', loadout_id: null });
    mockGear = { data: [], isLoading: false, isError: false };
    await renderScreen(<TripDetailScreen />);
    expect(screen.getByText('No gear recorded')).toBeTruthy();
    expect(screen.queryByText('0 of 0 used')).toBeNull();
  });

  it('zeigt Platzhalter, solange die Ausrüstung lädt, und einen Fehler mit Wiederholen', async () => {
    mockGear = { data: undefined, isLoading: true, isError: false };
    const { unmount } = await renderScreen(<TripDetailScreen />);
    expect(screen.queryByText('2 of 3 used')).toBeNull();
    await unmount();

    mockGear = { data: undefined, isLoading: false, isError: true };
    await renderScreen(<TripDetailScreen />);
    await fireEvent.press(screen.getByLabelText('Try again'));
    expect(mockRefetchGear).toHaveBeenCalled();
  });

  it('kennzeichnet eine laufende Tour', async () => {
    mockTrip = trip({ id: 't1', start_date: daysFromToday(-1), end_date: daysFromToday(2) });
    await renderScreen(<TripDetailScreen />);
    expect(screen.getByText('Ongoing')).toBeTruthy();
  });

  it('öffnet das Formular zum Bearbeiten', async () => {
    await renderScreen(<TripDetailScreen />);
    await fireEvent.press(screen.getByLabelText('Edit'));
    expect(routerMock.router.push).toHaveBeenCalledWith({ pathname: '/trips/form', params: { id: 't1' } });
  });

  it('fragt vor dem Löschen nach und löscht erst nach Bestätigung', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderScreen(<TripDetailScreen />);

    await fireEvent.press(screen.getByLabelText('Delete'));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(mockDelete).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0][2] ?? [];
    buttons.find((button) => button.style === 'destructive')?.onPress?.();
    expect(mockDelete).toHaveBeenCalledWith(mockTrip, expect.any(Object));
    mockDelete.mock.calls[0][1].onSuccess();
    expect(routerMock.router.back).toHaveBeenCalled();
    alert.mockRestore();
  });

  it('zeigt bei unbekannter Tour einen Hinweis mit Zurück', async () => {
    mockTrip = null;
    await renderScreen(<TripDetailScreen />);
    expect(screen.getByText('Trip not found')).toBeTruthy();
    await fireEvent.press(screen.getByText('Back'));
    expect(routerMock.router.back).toHaveBeenCalled();
  });
});
