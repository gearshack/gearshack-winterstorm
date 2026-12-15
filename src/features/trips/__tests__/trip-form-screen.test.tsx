import { act, fireEvent, screen } from '@testing-library/react-native';

import TripFormScreen from '@/app/(app)/trips/form';
import * as routerMock from '@/test/expo-router-mock';
import { loadout as mockLoadoutFixture } from '@/test/loadout-fixtures';
import { renderScreen } from '@/test/render';
import { daysFromToday, trip } from '@/test/trip-fixtures';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('@react-native-community/datetimepicker', () => 'DateTimePicker');

const mockCreate = jest.fn();
const mockUpdate = jest.fn();
let mockExisting: ReturnType<typeof trip> | null = null;

jest.mock('@/features/trips/queries', () => ({
  useTrip: () => ({ data: mockExisting, isLoading: false }),
  useCreateTrip: () => ({ mutate: mockCreate, isPending: false }),
  useUpdateTrip: () => ({ mutate: mockUpdate, isPending: false }),
}));
jest.mock('@/features/loadouts/queries', () => ({
  useLoadouts: () => ({ data: [mockLoadoutFixture({ id: 'l1', name: 'Alpen im August' }), mockLoadoutFixture({ id: 'l2', name: 'Norwegen' })] }),
  useLoadoutWeights: () => ({ weights: new Map(), isLoading: false }),
  useActivityTypes: () => ({
    data: [
      { slug: 'hiking', nameEn: 'Hiking', nameDe: 'Wandern', displayOrder: 10 },
      { slug: 'camping', nameEn: 'Camping', nameDe: 'Camping', displayOrder: 20 },
    ],
    isError: false,
    refetch: jest.fn(),
  }),
}));
jest.mock('@/features/profile/queries', () => ({ usePreferences: () => ({ weightUnit: 'g', currency: 'EUR' }) }));

const today = daysFromToday(0);

beforeEach(() => {
  jest.clearAllMocks();
  mockExisting = null;
  routerMock.params.current = {};
});

describe('TripFormScreen (neu)', () => {
  it('verlangt einen Namen', async () => {
    await renderScreen(<TripFormScreen />);
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText('Please enter a name.')).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('legt eine eintägige Tour ab heute ohne Packliste an und öffnet sie danach', async () => {
    await renderScreen(<TripFormScreen />);
    await fireEvent.changeText(screen.getByTestId('field-title'), '  Kungsleden  ');
    await fireEvent.changeText(screen.getByTestId('field-location'), 'Abisko');
    await fireEvent.press(screen.getByLabelText('Save'));

    expect(mockCreate).toHaveBeenCalledTimes(1);
    const [input, options] = mockCreate.mock.calls[0];
    expect(input).toEqual({ title: 'Kungsleden', description: null, location: 'Abisko', startDate: today, endDate: null, activityType: null, loadoutId: null });

    options.onSuccess({ trip: { id: 'neu' }, gear: [] });
    expect(routerMock.router.back).toHaveBeenCalled();
    expect(routerMock.router.push).toHaveBeenCalledWith('/trips/neu');
  });

  it('wählt genau eine Aktivität und nimmt sie beim erneuten Antippen zurück', async () => {
    await renderScreen(<TripFormScreen />);
    await fireEvent.changeText(screen.getByTestId('field-title'), 'A');
    await fireEvent.press(screen.getByLabelText('Hiking'));
    await fireEvent.press(screen.getByLabelText('Camping'));
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockCreate.mock.calls[0][0].activityType).toBe('camping');

    await fireEvent.press(screen.getByLabelText('Camping'));
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockCreate.mock.calls[1][0].activityType).toBeNull();
  });

  it('setzt das Ende beim ersten Antippen auf den Beginn und schiebt es mit, wenn der Beginn später liegt', async () => {
    await renderScreen(<TripFormScreen />);
    await fireEvent.changeText(screen.getByTestId('field-title'), 'A');

    await fireEvent.press(screen.getByLabelText('End'));
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockCreate.mock.calls[0][0]).toMatchObject({ startDate: today, endDate: today });

    // Beginn auf einen späteren Tag: das Ende darf nicht davor liegen.
    const later = new Date();
    later.setDate(later.getDate() + 10);
    await fireEvent(screen.getByLabelText('Start'), 'change', {}, later);
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockCreate.mock.calls[1][0]).toMatchObject({ startDate: daysFromToday(10), endDate: daysFromToday(10) });
  });

  it('wählt eine Packliste aus der Liste', async () => {
    await renderScreen(<TripFormScreen />);
    await fireEvent.changeText(screen.getByTestId('field-title'), 'A');

    await fireEvent.press(screen.getByTestId('field-loadout'));
    expect(screen.getByText('Choose loadout')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('loadout-option-l2'));
    expect(screen.getAllByText('Norwegen').length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockCreate.mock.calls[0][0].loadoutId).toBe('l2');
  });

  it('nimmt eine vorgegebene Packliste aus der Packlisten-Ansicht auf', async () => {
    routerMock.params.current = { loadoutId: 'l1' };
    await renderScreen(<TripFormScreen />);
    expect(screen.getAllByText('Alpen im August').length).toBeGreaterThan(0);
    await fireEvent.changeText(screen.getByTestId('field-title'), 'A');
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockCreate.mock.calls[0][0].loadoutId).toBe('l1');
  });

  it('zeigt einen Speicherfehler an', async () => {
    await renderScreen(<TripFormScreen />);
    await fireEvent.changeText(screen.getByTestId('field-title'), 'A');
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {
      mockCreate.mock.calls[0][1].onError(new Error('boom'));
    });
    expect(await screen.findByText('The trip could not be saved. Please try again.')).toBeTruthy();
  });
});

describe('TripFormScreen (bearbeiten)', () => {
  beforeEach(() => {
    routerMock.params.current = { id: 't1' };
    mockExisting = trip({
      id: 't1',
      title: 'Kungsleden',
      location: 'Abisko',
      description: 'Acht Tage',
      start_date: '2026-08-10',
      end_date: '2026-08-17',
      activity_type: 'hiking',
      loadout_id: 'l1',
    });
  });

  it('füllt das Formular vor, schreibt Änderungen über update und lässt die Packliste unangetastet', async () => {
    await renderScreen(<TripFormScreen />);
    expect(screen.getByTestId('field-title').props.value).toBe('Kungsleden');

    await fireEvent.changeText(screen.getByTestId('field-title'), 'Kungsleden Süd');
    await fireEvent.press(screen.getByLabelText('Save'));

    expect(mockCreate).not.toHaveBeenCalled();
    const [args] = mockUpdate.mock.calls[0];
    expect(args.previous).toBe(mockExisting);
    expect(args.changes).toEqual({ title: 'Kungsleden Süd', description: 'Acht Tage', location: 'Abisko', startDate: '2026-08-10', endDate: '2026-08-17', activityType: 'hiking' });
    expect('loadoutId' in args.changes).toBe(false);
  });

  it('zeigt die Packliste nur an und erklärt, warum sie sich nicht ändern lässt', async () => {
    await renderScreen(<TripFormScreen />);
    expect(screen.getByText('Alpen im August')).toBeTruthy();
    expect(screen.getByText('The loadout can not be changed once the trip exists.')).toBeTruthy();
    expect(screen.queryByTestId('field-loadout')).toBeNull();
  });

  it('kehrt nach dem Speichern ohne neue Seite zurück', async () => {
    await renderScreen(<TripFormScreen />);
    await fireEvent.press(screen.getByLabelText('Save'));
    mockUpdate.mock.calls[0][1].onSuccess();
    expect(routerMock.router.back).toHaveBeenCalled();
    expect(routerMock.router.push).not.toHaveBeenCalled();
  });
});
