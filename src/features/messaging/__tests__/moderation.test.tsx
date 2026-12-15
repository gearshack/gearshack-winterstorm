import { act, renderHook } from '@testing-library/react-native';
import { Alert } from 'react-native';

import i18n from '@/i18n';

import { useMessageModeration, type MessageModerationTarget } from '../moderation';

const mockReport = jest.fn();
jest.mock('../queries', () => ({ useReportUser: () => ({ mutate: mockReport }) }));
const mockBlock = jest.fn();
jest.mock('@/features/community/blocks', () => ({ useBlockUser: () => ({ mutate: mockBlock }) }));

const mockShowActionSheet = jest.fn();
jest.mock('@/lib/action-sheet', () => ({ showActionSheet: (options: unknown) => mockShowActionSheet(options) }));

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

beforeEach(() => {
  jest.clearAllMocks();
});

type Sheet = { title: string; message: string; cancelLabel: string; actions: { label: string; destructive?: boolean; onPress: () => void }[] };

async function open(target: MessageModerationTarget): Promise<Sheet> {
  const { result } = await renderHook(() => useMessageModeration());
  await act(async () => result.current(target));
  return mockShowActionSheet.mock.calls[0][0] as Sheet;
}

describe('useMessageModeration', () => {
  const user: MessageModerationTarget = { userId: 'u2', userName: 'Mira Berg' };

  it('zeigt die Meldegründe und das Blockieren in einem Blatt', async () => {
    const sheet = await open(user);
    expect(sheet.title).toBe('Report Mira Berg');
    expect(sheet.message).toBe('Why do you want to report it? You can also block this person.');
    expect(sheet.cancelLabel).toBe('Cancel');
    expect(sheet.actions.map((a) => a.label)).toEqual(['Spam', 'Harassment', 'Inappropriate content', 'Other', 'Block Mira Berg']);
    expect(sheet.actions.map((a) => Boolean(a.destructive))).toEqual([false, false, false, false, true]);
  });

  it('nennt bei einer Nachricht den Titel "Report this message"', async () => {
    const sheet = await open({ ...user, messageId: 'm5' });
    expect(sheet.title).toBe('Report this message');
  });

  it('nennt einen unbekannten Nutzer "Former member"', async () => {
    const sheet = await open({ userId: 'u2', userName: null });
    expect(sheet.title).toBe('Report Former member');
    expect(sheet.actions.at(-1)?.label).toBe('Block Former member');
  });

  it('meldet den Nutzer mit dem gewählten Grund und bedankt sich', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const sheet = await open(user);
    sheet.actions[1].onPress();
    expect(mockReport).toHaveBeenCalledWith({ reportedUserId: 'u2', messageId: undefined, reason: 'harassment' }, expect.any(Object));
    mockReport.mock.calls[0][1].onSuccess();
    expect(alert).toHaveBeenCalledWith('Thank you. We will review it.');
    alert.mockRestore();
  });

  it('meldet genau die Nachricht, wenn eine angegeben ist', async () => {
    const sheet = await open({ ...user, messageId: 'm5' });
    sheet.actions[0].onPress();
    expect(mockReport).toHaveBeenCalledWith({ reportedUserId: 'u2', messageId: 'm5', reason: 'spam' }, expect.any(Object));
  });

  it('sagt, wenn das Melden scheitert', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const sheet = await open(user);
    sheet.actions[0].onPress();
    mockReport.mock.calls[0][1].onError(new Error('netz'));
    expect(alert).toHaveBeenCalledWith('The report could not be sent. Please try again.');
    alert.mockRestore();
  });

  it('fragt vor dem Blockieren nach und blockiert erst nach der Bestätigung', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const sheet = await open(user);
    sheet.actions.at(-1)?.onPress();
    expect(mockBlock).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0][2] as { text: string; style?: string; onPress?: () => void }[];
    expect(buttons.map((b) => b.text)).toEqual(['Cancel', 'Block']);
    buttons[1].onPress?.();
    expect(mockBlock).toHaveBeenCalledWith('u2', expect.any(Object));

    alert.mockClear();
    mockBlock.mock.calls[0][1].onSuccess();
    expect(alert).toHaveBeenCalledWith('Mira Berg is blocked.');
    alert.mockClear();
    mockBlock.mock.calls[0][1].onError(new Error('netz'));
    expect(alert).toHaveBeenCalledWith('The user could not be blocked. Please try again.');
    alert.mockRestore();
  });
});
