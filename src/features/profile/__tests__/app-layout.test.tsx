import { screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import AppTabsLayout from '@/app/(app)/_layout';
import { profile } from '@/test/profile-fixtures';
import { renderScreen } from '@/test/render';

jest.mock('expo-router/native-tabs', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  const Trigger = Object.assign(({ name, hidden, children }: { name: string; hidden?: boolean; children?: ReactNode }) => (
    <>
      <MockText testID={`tab-${name}`}>{hidden ? 'hidden' : 'visible'}</MockText>
      {children}
    </>
  ), {
    Label: () => null,
    Icon: () => null,
    Badge: ({ hidden, children }: { hidden?: boolean; children?: string }) => <MockText testID="badge">{hidden ? 'badge-hidden' : `badge-${children}`}</MockText>,
  });
  return { NativeTabs: Object.assign(({ children }: { children?: ReactNode }) => <MockText testID="tabs">{children}</MockText>, { Trigger }) };
});

let mockFlags: Record<string, boolean>;
jest.mock('@/features/flags/queries', () => ({
  useFeatureFlag: (key: string | string[]) => ({ enabled: (typeof key === 'string' ? [key] : key).some((k) => mockFlags[k] === true), isLoading: false }),
}));

let mockUnread = 0;
const mockRealtime = jest.fn();
jest.mock('@/features/messaging/queries', () => ({
  useMessagingRealtime: (enabled: boolean) => mockRealtime(enabled),
  useUnreadTotal: (enabled: boolean) => (enabled ? mockUnread : 0),
}));

let mockProfile: ReturnType<typeof profile> | null | undefined;
jest.mock('@/features/profile/queries', () => ({ useProfile: () => ({ data: mockProfile }) }));

jest.mock('@/features/profile/components/account-status-screen', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return {
    isBlockedAccountStatus: (status: string) => ['deleted', 'suspended', 'banned'].includes(status),
    AccountStatusScreen: ({ status }: { status: string }) => <MockText testID="account-status">{status}</MockText>,
  };
});

beforeEach(() => {
  jest.clearAllMocks();
  mockFlags = { trip_reports: false, community: true };
  mockUnread = 0;
});

describe('(app)/_layout', () => {
  it('zeigt die Tabs und blendet nach den Schaltern des Webs aus', async () => {
    mockProfile = profile();
    await renderScreen(<AppTabsLayout />);
    expect(screen.getByTestId('tabs')).toBeTruthy();
    expect(screen.getByTestId('tab-trips')).toHaveTextContent('hidden');
    expect(screen.getByTestId('tab-community')).toHaveTextContent('visible');
    expect(screen.queryByTestId('account-status')).toBeNull();
  });

  it('zeigt den Community-Tab auch, wenn nur Nachrichten offen sind, mit Zähler und Echtzeit', async () => {
    mockProfile = profile();
    mockFlags = { community: false, messaging: true };
    mockUnread = 4;
    await renderScreen(<AppTabsLayout />);
    expect(screen.getByTestId('tab-community')).toHaveTextContent('visible');
    expect(screen.getByTestId('badge')).toHaveTextContent('badge-4');
    expect(mockRealtime).toHaveBeenCalledWith(true);
  });

  it('zeigt den Community-Tab auch, wenn nur der VIP-Bereich offen ist', async () => {
    mockProfile = profile();
    mockFlags = { community: false, messaging: false, vip_area: true };
    await renderScreen(<AppTabsLayout />);
    expect(screen.getByTestId('tab-community')).toHaveTextContent('visible');
    expect(mockRealtime).toHaveBeenCalledWith(false);
  });

  it('versteckt Zähler und Echtzeit, solange Nachrichten aus sind', async () => {
    mockProfile = profile();
    mockUnread = 9;
    await renderScreen(<AppTabsLayout />);
    expect(screen.getByTestId('badge')).toHaveTextContent('badge-hidden');
    expect(mockRealtime).toHaveBeenCalledWith(false);
  });

  it('versteckt den Community-Tab, wenn weder Community noch Nachrichten noch VIP offen sind', async () => {
    mockProfile = profile();
    mockFlags = {};
    await renderScreen(<AppTabsLayout />);
    expect(screen.getByTestId('tab-community')).toHaveTextContent('hidden');
  });

  it('zeigt die Tabs auch, solange das Profil noch lädt', async () => {
    mockProfile = undefined;
    await renderScreen(<AppTabsLayout />);
    expect(screen.getByTestId('tabs')).toBeTruthy();
  });

  it.each(['deleted', 'suspended', 'banned'])('zeigt bei Status %s nur die Statusseite', async (accountStatus) => {
    mockProfile = profile({ accountStatus });
    await renderScreen(<AppTabsLayout />);
    expect(screen.getByTestId('account-status')).toHaveTextContent(accountStatus);
    expect(screen.queryByTestId('tabs')).toBeNull();
  });
});
