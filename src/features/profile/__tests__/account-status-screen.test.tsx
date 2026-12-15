import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { renderScreen } from '@/test/render';

import { AccountError } from '../account';
import { AccountStatusScreen, isBlockedAccountStatus } from '../components/account-status-screen';

const mockSignOut = jest.fn();
jest.mock('@/features/auth/actions', () => ({ signOut: () => mockSignOut() }));

const mockRestore = jest.fn();
let mockRestorePending = false;
jest.mock('@/features/profile/account', () => ({
  ...jest.requireActual('@/features/profile/account'),
  useRestoreAccount: () => ({ mutate: mockRestore, isPending: mockRestorePending }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: new Date('2026-12-15T12:00:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
  mockSignOut.mockResolvedValue(undefined);
  mockRestorePending = false;
});
afterEach(() => jest.useRealTimers());

describe('isBlockedAccountStatus', () => {
  it('kennt die Status, bei denen die App nichts zeigt', () => {
    expect(isBlockedAccountStatus('deleted')).toBe(true);
    expect(isBlockedAccountStatus('suspended')).toBe(true);
    expect(isBlockedAccountStatus('banned')).toBe(true);
    expect(isBlockedAccountStatus('active')).toBe(false);
  });
});

describe('AccountStatusScreen: zur Löschung vorgemerkt', () => {
  it('nennt das Datum und bietet Wiederherstellen an', async () => {
    await renderScreen(<AccountStatusScreen status="deleted" deletedAt="2026-12-10T08:00:00Z" />);
    expect(screen.getByText('Your account is marked for deletion')).toBeTruthy();
    expect(screen.getByText(/deleted for good on .*2027/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('restore-account'));
    expect(mockRestore).toHaveBeenCalledWith('2026-12-10T08:00:00Z', expect.any(Object));
  });

  it('bietet nach Ablauf der Frist nur noch das Abmelden an', async () => {
    await renderScreen(<AccountStatusScreen status="deleted" deletedAt="2026-10-01T08:00:00Z" />);
    expect(screen.getByText('The restore period is over. Your account is being deleted.')).toBeTruthy();
    expect(screen.queryByTestId('restore-account')).toBeNull();
    expect(screen.getByTestId('account-sign-out')).toBeTruthy();
  });

  it('meldet einen abgelaufenen oder gescheiterten Versuch verschieden', async () => {
    await renderScreen(<AccountStatusScreen status="deleted" deletedAt="2026-12-10T08:00:00Z" />);
    await fireEvent.press(screen.getByTestId('restore-account'));
    await act(async () => mockRestore.mock.calls[0][1].onError(new Error('offline')));
    expect(screen.getByText('Your account could not be restored. Please try again.')).toBeTruthy();
    await act(async () => mockRestore.mock.calls[0][1].onError(new AccountError('expired')));
    expect(screen.getAllByText('The restore period is over. Your account is being deleted.').length).toBeGreaterThan(0);
  });
});

describe('AccountStatusScreen: gesperrt', () => {
  it.each(['suspended', 'banned'] as const)('zeigt bei %s Hinweis und nur das Abmelden', async (status) => {
    await renderScreen(<AccountStatusScreen status={status} deletedAt={null} />);
    expect(screen.getByText('Your account is suspended')).toBeTruthy();
    expect(screen.getByText('Please contact support at info@gearshack.app.')).toBeTruthy();
    expect(screen.queryByTestId('restore-account')).toBeNull();
  });

  it('meldet ab und zeigt einen Fehler, wenn das scheitert', async () => {
    mockSignOut.mockRejectedValueOnce(new Error('offline'));
    await renderScreen(<AccountStatusScreen status="suspended" deletedAt={null} />);
    await fireEvent.press(screen.getByTestId('account-sign-out'));
    expect(await screen.findByText('Sign out failed. Please try again.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('account-sign-out'));
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(2));
  });
});
