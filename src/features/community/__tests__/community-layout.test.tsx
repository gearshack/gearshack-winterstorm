import { fireEvent, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import CommunityHubScreen from '@/app/(app)/community/index';
import CommunityLayout from '@/app/(app)/community/_layout';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';

let mockFlag: { enabled: boolean; isLoading: boolean };
const mockFlagKeys: unknown[] = [];
let mockFlags: Record<string, boolean>;

jest.mock('expo-router', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  const mock = jest.requireActual('@/test/expo-router-mock');
  const Stack = Object.assign(({ children }: { children?: ReactNode }) => <MockText>stack-geöffnet{children}</MockText>, { Screen: () => null, SearchBar: () => null, Toolbar: mock.Stack.Toolbar });
  return { ...mock, Stack };
});
jest.mock('@/features/flags/queries', () => ({
  useFeatureFlag: (key: unknown) => {
    mockFlagKeys.push(key);
    return mockFlag;
  },
  useFeatureFlags: () => ({ flags: mockFlags, isLoading: false, isError: false }),
}));

let mockUnread = 0;
jest.mock('@/features/messaging/queries', () => ({ useUnreadTotal: () => mockUnread }));

let mockRequests: { direction: 'incoming' | 'outgoing' }[] | undefined;
const mockUseFriendRequests = jest.fn();
jest.mock('@/features/social/friend-queries', () => ({
  useFriendRequests: (enabled: boolean) => {
    mockUseFriendRequests(enabled);
    return { data: mockRequests };
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockUnread = 0;
  mockRequests = [];
  mockFlagKeys.length = 0;
  mockFlag = { enabled: true, isLoading: false };
  mockFlags = { community: true, community_bulletin: true };
});

describe('CommunityLayout', () => {
  it('öffnet den Bereich, wenn der Schalter an ist', async () => {
    await renderScreen(<CommunityLayout />);
    expect(screen.getByText(/stack-geöffnet/)).toBeTruthy();
  });

  it('führt zurück ins Inventar, wenn der Schalter aus ist', async () => {
    mockFlag = { enabled: false, isLoading: false };
    await renderScreen(<CommunityLayout />);
    expect(screen.getByText('weiter-zu-/inventory')).toBeTruthy();
    expect(screen.queryByText(/stack-geöffnet/)).toBeNull();
  });

  it('wartet mit Platzhaltern, bis der Schalter bekannt ist, und leitet nicht vorzeitig um', async () => {
    mockFlag = { enabled: false, isLoading: true };
    await renderScreen(<CommunityLayout />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
    expect(screen.queryByText(/weiter-zu/)).toBeNull();
  });
});

describe('CommunityLayout: Tab-Schalter', () => {
  it('lässt mehrere Schalter zu: Community, Nachrichten oder VIP-Bereich öffnet den Tab', async () => {
    await renderScreen(<CommunityLayout />);
    expect(mockFlagKeys[0]).toEqual(['community', 'messaging', 'vip_area']);
  });
});

describe('CommunityHubScreen', () => {
  it('zeigt die Pinnwand und öffnet sie', async () => {
    await renderScreen(<CommunityHubScreen />);
    expect(screen.getByText('Board')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('community-section-board'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/community/board');
  });

  it('zeigt Nachrichten mit Zähler, wenn der Schalter an ist', async () => {
    mockFlags = { messaging: true, community_bulletin: false };
    mockUnread = 3;
    await renderScreen(<CommunityHubScreen />);
    expect(screen.getByText('Messages')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.queryByTestId('community-section-board')).toBeNull();
    await fireEvent.press(screen.getByTestId('community-section-messages'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/community/messages');
  });

  it('kürzt große Zähler und zeigt bei null keinen', async () => {
    mockFlags = { messaging: true };
    mockUnread = 250;
    const first = await renderScreen(<CommunityHubScreen />);
    expect(screen.getByText('99+')).toBeTruthy();
    await first.unmount();
    mockUnread = 0;
    await renderScreen(<CommunityHubScreen />);
    expect(screen.queryByText('0')).toBeNull();
  });

  it('zeigt Freunde mit der Zahl offener eingehender Anfragen', async () => {
    mockFlags = { messaging: true };
    mockRequests = [{ direction: 'incoming' }, { direction: 'incoming' }, { direction: 'outgoing' }];
    await renderScreen(<CommunityHubScreen />);
    expect(screen.getByText('Friends')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(mockUseFriendRequests).toHaveBeenLastCalledWith(true);
    await fireEvent.press(screen.getByTestId('community-section-friends'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/community/friends');
  });

  it('zeigt Freunde ohne Zähler, wenn nichts offen ist, und lädt Anfragen nur bei freigegebenen Nachrichten', async () => {
    mockFlags = { messaging: true };
    mockRequests = [{ direction: 'outgoing' }];
    const first = await renderScreen(<CommunityHubScreen />);
    expect(screen.getByTestId('community-section-friends')).toBeTruthy();
    expect(screen.queryByText('1')).toBeNull();
    await first.unmount();

    mockFlags = { community: true, community_bulletin: true };
    await renderScreen(<CommunityHubScreen />);
    expect(mockUseFriendRequests).toHaveBeenLastCalledWith(false);
    expect(screen.queryByTestId('community-section-friends')).toBeNull();
  });

  it('zeigt den VIP-Bereich nur, wenn sein Schalter an ist, und öffnet ihn', async () => {
    mockFlags = { vip_area: true, community_bulletin: false };
    await renderScreen(<CommunityHubScreen />);
    expect(screen.getByText('VIP loadouts')).toBeTruthy();
    expect(screen.getByText('Profiles and packing lists of outdoor pros')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('community-section-vip'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/community/vip');
  });

  it('blendet den VIP-Bereich aus, solange sein Schalter aus ist', async () => {
    mockFlags = { community: true, community_bulletin: true, vip_area: false };
    await renderScreen(<CommunityHubScreen />);
    expect(screen.queryByTestId('community-section-vip')).toBeNull();
    expect(screen.getByTestId('community-section-board')).toBeTruthy();
  });

  it('versteckt einen Bereich, dessen Schalter aus ist', async () => {
    mockFlags = { community: true, community_bulletin: false };
    await renderScreen(<CommunityHubScreen />);
    expect(screen.queryByTestId('community-section-board')).toBeNull();
    expect(screen.getByText('Nothing to see yet')).toBeTruthy();
  });
});
