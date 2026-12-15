import { fireEvent, screen } from '@testing-library/react-native';

import PreferencesScreen from '@/app/(app)/settings/preferences';
import { profile } from '@/test/profile-fixtures';
import { renderScreen } from '@/test/render';

const mockMutate = jest.fn();
const mockRefetch = jest.fn();
let mockState: { data: ReturnType<typeof profile> | null | undefined; isLoading: boolean };
let mockUpdate: { isError: boolean };
jest.mock('@/features/profile/queries', () => ({
  useProfile: () => ({ ...mockState, refetch: mockRefetch }),
  useUpdateProfile: () => ({ mutate: mockMutate, ...mockUpdate }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockState = { data: profile({ weightUnit: 'g', currency: 'EUR' }), isLoading: false };
  mockUpdate = { isError: false };
});

describe('PreferencesScreen', () => {
  it('markiert die aktuelle Einheit und Währung', async () => {
    mockState = { data: profile({ weightUnit: 'oz', currency: 'USD' }), isLoading: false };
    await renderScreen(<PreferencesScreen />);
    expect(screen.getByLabelText('oz').props.accessibilityState.selected).toBe(true);
    expect(screen.getByLabelText('g').props.accessibilityState.selected).toBe(false);
    expect(screen.getByLabelText('USD').props.accessibilityState.selected).toBe(true);
  });

  it('speichert die Einheit sofort', async () => {
    await renderScreen(<PreferencesScreen />);
    await fireEvent.press(screen.getByLabelText('lb'));
    expect(mockMutate).toHaveBeenCalledWith({ preferred_weight_unit: 'lb' });
  });

  it('speichert die Währung sofort', async () => {
    await renderScreen(<PreferencesScreen />);
    await fireEvent.press(screen.getByLabelText('CHF'));
    expect(mockMutate).toHaveBeenCalledWith({ preferred_currency: 'CHF' });
  });

  it('zeigt eine im Web gesetzte, nicht gelistete Währung zusätzlich an', async () => {
    mockState = { data: profile({ currency: 'ISK' }), isLoading: false };
    await renderScreen(<PreferencesScreen />);
    expect(screen.getByLabelText('ISK').props.accessibilityState.selected).toBe(true);
  });

  it('zeigt Beispiele in der gewählten Einheit', async () => {
    mockState = { data: profile({ weightUnit: 'kg' }), isLoading: false };
    await renderScreen(<PreferencesScreen />);
    expect(screen.getByText(/1,250 g is shown as 1\.25\s?kg/)).toBeTruthy();
  });

  it('meldet, wenn das Speichern scheitert', async () => {
    mockUpdate = { isError: true };
    await renderScreen(<PreferencesScreen />);
    expect(screen.getByText('Your changes could not be saved. Please try again.')).toBeTruthy();
  });

  it('zeigt Platzhalter beim Laden und bietet bei Fehlern erneutes Laden an', async () => {
    mockState = { data: undefined, isLoading: true };
    const first = await renderScreen(<PreferencesScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
    await first.unmount();

    mockState = { data: null, isLoading: false };
    await renderScreen(<PreferencesScreen />);
    await fireEvent.press(screen.getByLabelText('Try again'));
    expect(mockRefetch).toHaveBeenCalled();
  });
});
