import { fireEvent, screen } from '@testing-library/react-native';

import TripsScreen from '@/app/(app)/trips/index';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';
import { daysFromToday, trip } from '@/test/trip-fixtures';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));

const mockRefetch = jest.fn();
let mockQuery: { data?: ReturnType<typeof trip>[]; isLoading: boolean; isError: boolean; isRefetching: boolean };

jest.mock('@/features/trips/queries', () => ({ useTrips: () => ({ ...mockQuery, refetch: mockRefetch }) }));
jest.mock('@/features/loadouts/queries', () => ({
  useActivityTypes: () => ({ data: [{ slug: 'paddle', nameEn: 'Paddle boarding', nameDe: 'Stand-up-Paddling', displayOrder: 99 }] }),
}));
jest.mock('@/features/profile/queries', () => ({ usePreferences: () => ({ weightUnit: 'g', currency: 'EUR' }) }));

const running = trip({ id: 'run', title: 'Kungsleden', location: 'Abisko', start_date: daysFromToday(-1), end_date: daysFromToday(3), activity_type: 'hiking', total_weight_grams: 8200 });
const upcoming = trip({ id: 'soon', title: 'Dolomiten', start_date: daysFromToday(30), activity_type: 'paddle' });
const past = trip({ id: 'old', title: 'Harz im Mai', start_date: daysFromToday(-60), end_date: daysFromToday(-58) });

beforeEach(() => {
  jest.clearAllMocks();
  mockQuery = { data: [past, upcoming, running], isLoading: false, isError: false, isRefetching: false };
});

describe('TripsScreen', () => {
  it('gruppiert in anstehende und vergangene Touren und kennzeichnet die laufende', async () => {
    await renderScreen(<TripsScreen />);

    expect(screen.getByText('Upcoming')).toBeTruthy();
    expect(screen.getByText('Past')).toBeTruthy();
    expect(screen.getByText('Kungsleden')).toBeTruthy();
    expect(screen.getByText('Dolomiten')).toBeTruthy();
    expect(screen.getByText('Harz im Mai')).toBeTruthy();
    expect(screen.getByText('Ongoing')).toBeTruthy();
    // bekannte Aktivität übersetzt, neue Aktivität mit dem Namen aus der Datenbank
    expect(screen.getByText('Hiking')).toBeTruthy();
    expect(screen.getByText('Paddle boarding')).toBeTruthy();
    // 5 Tage, 8,2 kg
    expect(screen.getByText('Days: 5 · Weight: 8.2 kg')).toBeTruthy();
    expect(screen.getByText('Abisko')).toBeTruthy();
  });

  it('zeigt die nächste anstehende Tour vor der späteren und die jüngste vergangene zuerst', async () => {
    const later = trip({ id: 'later', title: 'Später', start_date: daysFromToday(90) });
    const older = trip({ id: 'older', title: 'Älter', start_date: daysFromToday(-200) });
    mockQuery = { data: [later, older, upcoming, past, running], isLoading: false, isError: false, isRefetching: false };
    await renderScreen(<TripsScreen />);

    const order = screen.getAllByTestId(/^trip-row-/).map((row) => row.props.testID);
    expect(order).toEqual(['trip-row-run', 'trip-row-soon', 'trip-row-later', 'trip-row-old', 'trip-row-older']);
  });

  it('öffnet eine Tour', async () => {
    await renderScreen(<TripsScreen />);
    await fireEvent.press(screen.getByTestId('trip-row-soon'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/trips/soon');
  });

  it('legt über die Symbolleiste eine neue Tour an', async () => {
    await renderScreen(<TripsScreen />);
    await fireEvent.press(screen.getByLabelText('New trip'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/trips/form');
  });

  it('zeigt bei fehlenden Touren einen Einstieg zum Planen', async () => {
    mockQuery = { data: [], isLoading: false, isError: false, isRefetching: false };
    await renderScreen(<TripsScreen />);
    expect(screen.getByText('No trips yet')).toBeTruthy();
    await fireEvent.press(screen.getByText('Plan a trip'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/trips/form');
  });

  it('meldet einen Ladefehler mit Wiederholen', async () => {
    mockQuery = { data: undefined, isLoading: false, isError: true, isRefetching: false };
    await renderScreen(<TripsScreen />);
    expect(screen.getByText('Trips could not be loaded')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('zeigt beim Laden Platzhalter statt einer leeren Liste', async () => {
    mockQuery = { data: undefined, isLoading: true, isError: false, isRefetching: false };
    await renderScreen(<TripsScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
    expect(screen.queryByText('No trips yet')).toBeNull();
  });
});
