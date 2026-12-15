import { fireEvent, screen } from '@testing-library/react-native';

import LoadoutFormScreen from '@/app/(app)/loadouts/form';
import * as routerMock from '@/test/expo-router-mock';
import { loadout } from '@/test/loadout-fixtures';
import { renderScreen } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('@react-native-community/datetimepicker', () => 'DateTimePicker');

const mockCreate = jest.fn();
const mockUpdate = jest.fn();
let mockExisting: ReturnType<typeof loadout> | null = null;

jest.mock('@/features/loadouts/queries', () => ({
  useLoadout: () => ({ data: mockExisting, isLoading: false }),
  useCreateLoadout: () => ({ mutate: mockCreate, isPending: false }),
  useUpdateLoadout: () => ({ mutate: mockUpdate, isPending: false }),
  useActivityTypes: () => ({
    data: [
      { slug: 'hiking', nameEn: 'Hiking', nameDe: 'Wandern', displayOrder: 10 },
      { slug: 'camping', nameEn: 'Camping', nameDe: 'Camping', displayOrder: 20 },
    ],
    isError: false,
    refetch: jest.fn(),
  }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockExisting = null;
  routerMock.params.current = {};
});

describe('LoadoutFormScreen (neu)', () => {
  it('verlangt einen Namen', async () => {
    await renderScreen(<LoadoutFormScreen />);
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(screen.getByText('Please enter a name.')).toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('speichert Name, Aktivitäten und Jahreszeiten und öffnet danach die neue Packliste', async () => {
    await renderScreen(<LoadoutFormScreen />);
    await fireEvent.changeText(screen.getByTestId('field-name'), '  Alpen  ');
    await fireEvent.press(screen.getByLabelText('Hiking'));
    await fireEvent.press(screen.getByLabelText('Winter'));
    await fireEvent.press(screen.getByLabelText('Spring'));
    await fireEvent.press(screen.getByLabelText('Save'));

    expect(mockCreate).toHaveBeenCalledTimes(1);
    const [input, options] = mockCreate.mock.calls[0];
    expect(input).toEqual({ name: 'Alpen', description: null, tripDate: null, activityTypes: ['hiking'], seasons: ['spring', 'winter'] });

    options.onSuccess({ id: 'neu' });
    expect(routerMock.router.back).toHaveBeenCalled();
    expect(routerMock.router.push).toHaveBeenCalledWith('/loadouts/neu');
  });

  it('nimmt eine Auswahl wieder zurück', async () => {
    await renderScreen(<LoadoutFormScreen />);
    await fireEvent.changeText(screen.getByTestId('field-name'), 'A');
    await fireEvent.press(screen.getByLabelText('Hiking'));
    await fireEvent.press(screen.getByLabelText('Hiking'));
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(mockCreate.mock.calls[0][0].activityTypes).toEqual([]);
  });

  it('zeigt einen Speicherfehler an', async () => {
    await renderScreen(<LoadoutFormScreen />);
    await fireEvent.changeText(screen.getByTestId('field-name'), 'A');
    await fireEvent.press(screen.getByLabelText('Save'));
    mockCreate.mock.calls[0][1].onError(new Error('boom'));
    expect(await screen.findByText("The loadout couldn't be saved. Please try again.")).toBeTruthy();
  });
});

describe('LoadoutFormScreen (bearbeiten)', () => {
  beforeEach(() => {
    routerMock.params.current = { id: 'l1' };
    mockExisting = loadout({ name: 'Alpen', description: 'Hüttentour', activity_types: ['camping'], seasons: ['summer'], trip_date: '2026-08-01' });
  });

  it('füllt das Formular vor und schreibt Änderungen über update', async () => {
    await renderScreen(<LoadoutFormScreen />);
    expect(screen.getByTestId('field-name').props.value).toBe('Alpen');

    await fireEvent.changeText(screen.getByTestId('field-name'), 'Alpen im August');
    await fireEvent.press(screen.getByLabelText('Save'));

    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockUpdate).toHaveBeenCalledWith(
      { id: 'l1', changes: { name: 'Alpen im August', description: 'Hüttentour', tripDate: '2026-08-01', activityTypes: ['camping'], seasons: ['summer'] } },
      expect.any(Object),
    );
  });

  it('kehrt nach dem Speichern ohne neue Seite zurück', async () => {
    await renderScreen(<LoadoutFormScreen />);
    await fireEvent.press(screen.getByLabelText('Save'));
    mockUpdate.mock.calls[0][1].onSuccess();
    expect(routerMock.router.back).toHaveBeenCalled();
    expect(routerMock.router.push).not.toHaveBeenCalled();
  });
});
