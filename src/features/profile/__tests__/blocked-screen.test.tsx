import { fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import BlockedUsersScreen from '@/app/(app)/settings/blocked';
import type { BlockedUser } from '@/features/community/blocks';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));

const mockUnblock = jest.fn();
const mockRefetch = jest.fn();
let mockState: { data?: BlockedUser[]; isLoading: boolean; isError: boolean; isRefetching: boolean };
jest.mock('@/features/community/blocks', () => ({
  useBlockedUsers: () => ({ ...mockState, refetch: mockRefetch }),
  useUnblockUser: () => ({ mutate: mockUnblock, isPending: false, variables: undefined }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  void routerMock;
  mockState = { data: [{ id: 'a', name: 'Ann', avatar: null }, { id: 'b', name: null, avatar: null }], isLoading: false, isError: false, isRefetching: false };
});

describe('BlockedUsersScreen', () => {
  it('listet die Blockierten, auch ohne Namen', async () => {
    await renderScreen(<BlockedUsersScreen />);
    expect(screen.getByText('Ann')).toBeTruthy();
    expect(screen.getByText('Former member')).toBeTruthy();
    expect(screen.getByText('You do not see posts or replies from these people.')).toBeTruthy();
  });

  it('hebt eine Sperre auf', async () => {
    await renderScreen(<BlockedUsersScreen />);
    await fireEvent.press(screen.getByTestId('unblock-a'));
    expect(mockUnblock).toHaveBeenCalledWith('a', expect.any(Object));
  });

  it('meldet, wenn das Aufheben scheitert', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen(<BlockedUsersScreen />);
    await fireEvent.press(screen.getByTestId('unblock-a'));
    mockUnblock.mock.calls[0][1].onError();
    expect(alert).toHaveBeenCalledWith('The block could not be removed. Please try again.');
    alert.mockRestore();
  });

  it('zeigt einen Leerzustand ohne Einleitung', async () => {
    mockState = { data: [], isLoading: false, isError: false, isRefetching: false };
    await renderScreen(<BlockedUsersScreen />);
    expect(screen.getByText('No blocked users')).toBeTruthy();
    expect(screen.queryByText('You do not see posts or replies from these people.')).toBeNull();
  });

  it('zeigt Platzhalter beim Laden', async () => {
    mockState = { data: undefined, isLoading: true, isError: false, isRefetching: false };
    await renderScreen(<BlockedUsersScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
  });

  it('bietet bei einem Fehler erneutes Laden an', async () => {
    mockState = { data: undefined, isLoading: false, isError: true, isRefetching: false };
    await renderScreen(<BlockedUsersScreen />);
    expect(screen.getByText('The list could not be loaded')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Try again'));
    expect(mockRefetch).toHaveBeenCalled();
  });
});
