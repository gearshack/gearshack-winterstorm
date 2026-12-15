import { fireEvent, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import CommunityHubScreen from '@/app/(app)/community/index';
import CommunityLayout from '@/app/(app)/community/_layout';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';

let mockFlag: { enabled: boolean; isLoading: boolean };
let mockFlags: Record<string, boolean>;

jest.mock('expo-router', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  const mock = jest.requireActual('@/test/expo-router-mock');
  const Stack = Object.assign(({ children }: { children?: ReactNode }) => <MockText>stack-geöffnet{children}</MockText>, { Screen: () => null, SearchBar: () => null, Toolbar: mock.Stack.Toolbar });
  return { ...mock, Stack };
});
jest.mock('@/features/flags/queries', () => ({
  useFeatureFlag: () => mockFlag,
  useFeatureFlags: () => ({ flags: mockFlags, isLoading: false, isError: false }),
}));

beforeEach(() => {
  jest.clearAllMocks();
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
    expect(screen.getByLabelText('loading')).toBeTruthy();
    expect(screen.queryByText(/weiter-zu/)).toBeNull();
  });
});

describe('CommunityHubScreen', () => {
  it('zeigt die Pinnwand und öffnet sie', async () => {
    await renderScreen(<CommunityHubScreen />);
    expect(screen.getByText('Board')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('community-section-board'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/community/board');
  });

  it('versteckt einen Bereich, dessen Schalter aus ist', async () => {
    mockFlags = { community: true, community_bulletin: false };
    await renderScreen(<CommunityHubScreen />);
    expect(screen.queryByTestId('community-section-board')).toBeNull();
    expect(screen.getByText('Nothing to see yet')).toBeTruthy();
  });
});
