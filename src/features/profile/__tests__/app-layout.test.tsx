import { screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import AppTabsLayout from '@/app/(app)/_layout';
import { profile } from '@/test/profile-fixtures';
import { renderScreen } from '@/test/render';

jest.mock('expo-router/native-tabs', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  const Trigger = Object.assign(({ name, hidden, children }: { name: string; hidden?: boolean; children?: ReactNode }) => <MockText testID={`tab-${name}`}>{hidden ? 'hidden' : 'visible'}{children}</MockText>, {
    Label: () => null,
    Icon: () => null,
  });
  return { NativeTabs: Object.assign(({ children }: { children?: ReactNode }) => <MockText testID="tabs">{children}</MockText>, { Trigger }) };
});

const mockFlags: Record<string, boolean> = { trip_reports: false, community: true };
jest.mock('@/features/flags/queries', () => ({ useFeatureFlag: (key: string) => ({ enabled: mockFlags[key] ?? false, isLoading: false }) }));

let mockProfile: ReturnType<typeof profile> | null | undefined;
jest.mock('@/features/profile/queries', () => ({ useProfile: () => ({ data: mockProfile }) }));

jest.mock('@/features/profile/components/account-status-screen', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return {
    isBlockedAccountStatus: (status: string) => ['deleted', 'suspended', 'banned'].includes(status),
    AccountStatusScreen: ({ status }: { status: string }) => <MockText testID="account-status">{status}</MockText>,
  };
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
