import { act, fireEvent, screen } from '@testing-library/react-native';

import VipDirectoryScreen from '@/app/(app)/community/vip/index';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';
import { vip } from '@/test/vip-fixtures';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));

let mockFlag: { enabled: boolean; isLoading: boolean };
jest.mock('@/features/flags/queries', () => ({ useFeatureFlag: () => mockFlag }));

const mockRefetch = jest.fn();
const mockUseVips = jest.fn();
let mockQuery: Record<string, unknown>;
jest.mock('@/features/vip/queries', () => ({
  useVips: (search: string) => {
    mockUseVips(search);
    return { refetch: mockRefetch, ...mockQuery };
  },
}));

const loaded = (data: unknown) => ({ data, isLoading: false, isError: false, isRefetching: false });

beforeEach(() => {
  jest.clearAllMocks();
  mockFlag = { enabled: true, isLoading: false };
  mockQuery = loaded([vip(), vip({ id: 'v2', name: 'Robert Klink', slug: 'robert-klink', featured: false, status: 'claimed', followerCount: 0, bio: '' })]);
});

describe('VipDirectoryScreen', () => {
  it('listet die Profile mit Einleitung, Namen, Beschreibung und Followern', async () => {
    await renderScreen(<VipDirectoryScreen />);
    expect(screen.getByText('Packing lists and gear tips from outdoor pros and creators.')).toBeTruthy();
    expect(screen.getByText('Devin (Backcountry Exposure)')).toBeTruthy();
    expect(screen.getByText('Gear reviews and tips for backpacking.')).toBeTruthy();
    expect(screen.getByText('Followers: 3')).toBeTruthy();
    expect(screen.getByText('Robert Klink')).toBeTruthy();
    expect(mockUseVips).toHaveBeenCalledWith('');
  });

  it('beschreibt jede Zeile für Screenreader samt Marken und Followern', async () => {
    await renderScreen(<VipDirectoryScreen />);
    const featured = screen.getByTestId('vip-devin-backcountry-exposure');
    expect(featured.props.accessibilityLabel).toBe('Devin (Backcountry Exposure), Featured, Followers: 3');
    expect(featured.props.accessibilityHint).toBe('Opens the profile');
    expect(screen.getByTestId('vip-robert-klink').props.accessibilityLabel).toBe('Robert Klink, Verified, Followers: 0');
  });

  it('öffnet das Profil über den Slug', async () => {
    await renderScreen(<VipDirectoryScreen />);
    await fireEvent.press(screen.getByTestId('vip-robert-klink'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/community/vip/robert-klink');
  });

  it('zeigt einen Leerzustand ohne Einleitung', async () => {
    mockQuery = loaded([]);
    await renderScreen(<VipDirectoryScreen />);
    expect(screen.getByText('No VIP profiles yet')).toBeTruthy();
    expect(screen.queryByText('Packing lists and gear tips from outdoor pros and creators.')).toBeNull();
  });

  it('zeigt beim Laden Platzhalter', async () => {
    mockQuery = { data: undefined, isLoading: true, isError: false, isRefetching: false };
    await renderScreen(<VipDirectoryScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
  });

  it('zeigt einen Fehler mit Wiederholen', async () => {
    mockQuery = { data: undefined, isLoading: false, isError: true, isRefetching: false };
    await renderScreen(<VipDirectoryScreen />);
    expect(screen.getByText('VIP profiles could not be loaded')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('lädt per Herunterziehen neu', async () => {
    await renderScreen(<VipDirectoryScreen />);
    await act(async () => screen.getByTestId('vip-list').props.refreshControl.props.onRefresh());
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('leitet zur Community-Übersicht, wenn der Bereich für den Nutzer aus ist', async () => {
    mockFlag = { enabled: false, isLoading: false };
    await renderScreen(<VipDirectoryScreen />);
    expect(screen.getByText('weiter-zu-/community')).toBeTruthy();
    expect(screen.queryByTestId('vip-list')).toBeNull();
  });

  it('wartet auf den Schalter, statt vorschnell umzuleiten', async () => {
    mockFlag = { enabled: false, isLoading: true };
    await renderScreen(<VipDirectoryScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
    expect(screen.queryByText('weiter-zu-/community')).toBeNull();
  });
});
