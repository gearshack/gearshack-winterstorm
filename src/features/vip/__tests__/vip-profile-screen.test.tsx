import { act, fireEvent, screen } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import { Alert } from 'react-native';

import VipProfileScreen from '@/app/(app)/community/vip/[slug]';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';
import { vipLoadoutSummary, vipProfile } from '@/test/vip-fixtures';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));

let mockFlag: { enabled: boolean; isLoading: boolean };
jest.mock('@/features/flags/queries', () => ({ useFeatureFlag: () => mockFlag }));
jest.mock('@/features/loadouts/queries', () => ({ useActivityTypes: () => ({ data: [] }) }));

const mockRefetch = jest.fn();
const mockToggle = jest.fn();
const mockUseVip = jest.fn();
const mockUseVipLoadouts = jest.fn();
let mockVip: Record<string, unknown>;
let mockLoadouts: Record<string, unknown>;
let mockPending = false;

jest.mock('@/features/vip/queries', () => ({
  useVip: (slug: unknown) => {
    mockUseVip(slug);
    return { refetch: mockRefetch, ...mockVip };
  },
  useVipLoadouts: (userId: unknown) => {
    mockUseVipLoadouts(userId);
    return mockLoadouts;
  },
  useToggleVipFollow: () => ({ mutate: mockToggle, isPending: mockPending }),
}));

const loaded = (data: unknown) => ({ data, isLoading: false, isError: false });

beforeEach(() => {
  jest.clearAllMocks();
  routerMock.params.current = { slug: 'devin-backcountry-exposure' };
  mockFlag = { enabled: true, isLoading: false };
  mockPending = false;
  mockVip = loaded(vipProfile());
  mockLoadouts = loaded([]);
});

describe('VipProfileScreen', () => {
  it('zeigt Name, Marke, Follower, Beschreibung und den Hinweis auf gepflegte Profile', async () => {
    await renderScreen(<VipProfileScreen />);
    expect(screen.getByText('Devin (Backcountry Exposure)')).toBeTruthy();
    expect(screen.getByText('Featured')).toBeTruthy();
    expect(screen.queryByText('Verified')).toBeNull();
    expect(screen.getByTestId('vip-followers').props.children).toBe('Followers: 3');
    expect(screen.getByText('Gear reviews and tips for backpacking.')).toBeTruthy();
    expect(screen.getByText('Devin (Backcountry Exposure)’s profile is maintained by the Gearshack community.')).toBeTruthy();
    expect(mockUseVip).toHaveBeenCalledWith('devin-backcountry-exposure');
  });

  it('markiert übernommene Profile als bestätigt und lässt den Pflege-Hinweis weg', async () => {
    mockVip = loaded(vipProfile({ status: 'claimed', featured: false, claimedByUserId: 'owner-1' }));
    await renderScreen(<VipProfileScreen />);
    expect(screen.getByText('Verified')).toBeTruthy();
    expect(screen.queryByText(/maintained by the Gearshack community/)).toBeNull();
  });

  it('folgt per Schaltfläche', async () => {
    await renderScreen(<VipProfileScreen />);
    expect(screen.getByText('Follow')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('vip-follow'));
    expect(mockToggle).toHaveBeenCalledWith({ vip: expect.objectContaining({ id: 'v1' }), follow: true }, expect.objectContaining({ onError: expect.any(Function) }));
  });

  it('entfolgt, wenn schon gefolgt wird', async () => {
    mockVip = loaded(vipProfile({ isFollowing: true }));
    await renderScreen(<VipProfileScreen />);
    expect(screen.getByText('Following')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('vip-follow'));
    expect(mockToggle).toHaveBeenCalledWith(expect.objectContaining({ follow: false }), expect.anything());
  });

  it('meldet, wenn das Folgen scheitert', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderScreen(<VipProfileScreen />);
    await fireEvent.press(screen.getByTestId('vip-follow'));
    await act(async () => mockToggle.mock.calls[0][1].onError());
    expect(alert).toHaveBeenCalledWith('That did not work. Please try again.');
    alert.mockRestore();
  });

  it('sperrt die Schaltfläche, solange gespeichert wird', async () => {
    mockPending = true;
    await renderScreen(<VipProfileScreen />);
    await fireEvent.press(screen.getByTestId('vip-follow'));
    expect(mockToggle).not.toHaveBeenCalled();
  });

  it('öffnet die Auftritte im Netz im Browser', async () => {
    await renderScreen(<VipProfileScreen />);
    await fireEvent.press(screen.getByTestId('vip-link-website'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://backcountryexposure.com');
    await fireEvent.press(screen.getByTestId('vip-link-youtube'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://www.youtube.com/@BackcountryExposure');
    expect(screen.queryByTestId('vip-link-instagram')).toBeNull();
  });

  it('lässt den Abschnitt Links weg, wenn es keine gibt', async () => {
    mockVip = loaded(vipProfile({ socialLinks: [] }));
    await renderScreen(<VipProfileScreen />);
    expect(screen.queryByText('On the web')).toBeNull();
  });

  it('zeigt ausgewählte Videos und öffnet sie auf YouTube', async () => {
    const videos = [{ url: 'https://youtu.be/abcdefghijk', id: 'abcdefghijk', thumbnail: 'https://img.youtube.com/vi/abcdefghijk/mqdefault.jpg', watchUrl: 'https://www.youtube.com/watch?v=abcdefghijk' }];
    mockVip = loaded(vipProfile({ videos }));
    await renderScreen(<VipProfileScreen />);
    expect(screen.getByText('Featured videos')).toBeTruthy();
    const video = screen.getByTestId('vip-video-abcdefghijk');
    expect(video.props.accessibilityRole).toBe('link');
    await fireEvent.press(video);
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith('https://www.youtube.com/watch?v=abcdefghijk');
  });

  it('lädt Packlisten nur für übernommene Profile', async () => {
    await renderScreen(<VipProfileScreen />);
    expect(mockUseVipLoadouts).toHaveBeenCalledWith(null);
    expect(screen.queryByText('Loadouts')).toBeNull();
  });

  it('zeigt die Packlisten übernommener Profile und öffnet sie', async () => {
    mockVip = loaded(vipProfile({ status: 'claimed', claimedByUserId: 'owner-1' }));
    mockLoadouts = loaded([vipLoadoutSummary(), vipLoadoutSummary({ id: 'l2', name: 'Winter kit', description: null, activityTypes: [], seasons: ['winter'] })]);
    await renderScreen(<VipProfileScreen />);
    expect(mockUseVipLoadouts).toHaveBeenCalledWith('owner-1');
    expect(screen.getByText('Lightweight desert setup')).toBeTruthy();
    const card = screen.getByTestId('vip-loadout-l1');
    expect(card.props.accessibilityLabel).toBe('PCT 2026 base kit, Hiking, Summer');
    await fireEvent.press(card);
    expect(routerMock.router.push).toHaveBeenCalledWith('/community/vip/loadout/l1');
    expect(screen.getByTestId('vip-loadout-l2')).toBeTruthy();
  });

  it('sagt, wenn ein übernommenes Profil noch keine Packlisten hat', async () => {
    mockVip = loaded(vipProfile({ status: 'claimed', claimedByUserId: 'owner-1' }));
    await renderScreen(<VipProfileScreen />);
    expect(screen.getByText('No loadouts yet.')).toBeTruthy();
  });

  it('zeigt einen Fehler, wenn die Packlisten nicht laden', async () => {
    mockVip = loaded(vipProfile({ status: 'claimed', claimedByUserId: 'owner-1' }));
    mockLoadouts = { data: undefined, isLoading: false, isError: true };
    await renderScreen(<VipProfileScreen />);
    expect(screen.getByText('Check your connection and try again.')).toBeTruthy();
  });

  it('zeigt "nicht gefunden" mit Zurück', async () => {
    mockVip = loaded(null);
    await renderScreen(<VipProfileScreen />);
    expect(screen.getByText('Profile not found')).toBeTruthy();
    await fireEvent.press(screen.getByText('Back'));
    expect(routerMock.router.back).toHaveBeenCalled();
  });

  it('fragt bei ungültigem Slug nichts an', async () => {
    routerMock.params.current = { slug: '../etc' };
    mockVip = loaded(null);
    await renderScreen(<VipProfileScreen />);
    expect(mockUseVip).toHaveBeenCalledWith(undefined);
    expect(screen.getByText('Profile not found')).toBeTruthy();
  });

  it('zeigt einen Fehler mit Wiederholen', async () => {
    mockVip = { data: undefined, isLoading: false, isError: true };
    await renderScreen(<VipProfileScreen />);
    expect(screen.getByText('VIP profiles could not be loaded')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('zeigt beim Laden Platzhalter', async () => {
    mockVip = { data: undefined, isLoading: true, isError: false };
    await renderScreen(<VipProfileScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
  });

  it('leitet zur Community-Übersicht, wenn der Bereich aus ist', async () => {
    mockFlag = { enabled: false, isLoading: false };
    await renderScreen(<VipProfileScreen />);
    expect(screen.getByText('weiter-zu-/community')).toBeTruthy();
  });
});
