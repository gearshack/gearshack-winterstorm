import { act, renderHook } from '@testing-library/react-native';
import { Alert } from 'react-native';

import i18n from '@/i18n';

import { BulletinError } from '../bulletin/bulletin';
import { useModeration, useWriteErrorMessage, type ModerationTarget } from '../moderation';

const mockMutate = jest.fn();
jest.mock('../bulletin/queries', () => ({ useReportContent: () => ({ mutate: mockMutate }) }));
const mockBlock = jest.fn();
jest.mock('../blocks', () => ({ useBlockUser: () => ({ mutate: mockBlock }) }));

const mockShowActionSheet = jest.fn();
jest.mock('@/lib/action-sheet', () => ({ showActionSheet: (options: unknown) => mockShowActionSheet(options) }));

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe('useWriteErrorMessage', () => {
  it('übersetzt bekannte Ablehnungen genau und alles andere allgemein', async () => {
    const { result } = await renderHook(() => useWriteErrorMessage());
    expect(result.current(new BulletinError('banned'))).toBe('You are currently banned from the board.');
    expect(result.current(new BulletinError('rateLimit'))).toBe("You have reached today's limit. Please try again tomorrow.");
    expect(result.current(new BulletinError('duplicate'))).toBe('You already posted this.');
    expect(result.current(new BulletinError('editWindowExpired'))).toBe('This post can no longer be edited. The 15 minutes are over.');
    expect(result.current(new Error('x'))).toBe('Your post could not be saved. Please try again.');
  });
});

describe('useModeration', () => {
  const target: ModerationTarget = { type: 'reply', id: 'r7', authorId: 'u9', authorName: 'Jonas Fels' };

  async function open(overrides: Partial<ModerationTarget> = {}) {
    const { result } = await renderHook(() => useModeration());
    await act(async () => result.current({ ...target, ...overrides }));
    return mockShowActionSheet.mock.calls[0][0] as { title: string; message: string; cancelLabel: string; actions: { label: string; destructive?: boolean; onPress: () => void }[] };
  }

  it('zeigt die vier Meldegründe und das Blockieren des Verfassers in einem Blatt', async () => {
    const options = await open();
    expect(options.title).toBe('Report this content');
    expect(options.message).toBe('Why do you want to report it? You can also block the author.');
    expect(options.cancelLabel).toBe('Cancel');
    expect(options.actions.map((action) => action.label)).toEqual(['Spam', 'Harassment', 'Inappropriate content', 'Other', 'Block Jonas Fels']);
    expect(options.actions.map((action) => Boolean(action.destructive))).toEqual([false, false, false, false, true]);
  });

  it('nennt einen unbekannten Verfasser "Former member"', async () => {
    const options = await open({ authorName: null });
    expect(options.actions.at(-1)?.label).toBe('Block Former member');
  });

  it('meldet mit dem gewählten Grund und bedankt sich', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const options = await open();

    options.actions[1].onPress();
    expect(mockMutate).toHaveBeenCalledWith({ targetType: 'reply', targetId: 'r7', reason: 'harassment' }, expect.any(Object));
    mockMutate.mock.calls[0][1].onSuccess();
    expect(alert).toHaveBeenCalledWith('Thank you. We will review it.');
    alert.mockRestore();
  });

  it('meldet einen Beitrag als Beitrag', async () => {
    const options = await open({ type: 'post', id: 'p3' });
    options.actions[0].onPress();
    expect(mockMutate).toHaveBeenCalledWith({ targetType: 'post', targetId: 'p3', reason: 'spam' }, expect.any(Object));
  });

  it('sagt bei einer zweiten Meldung desselben Inhalts, dass sie schon da ist', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const options = await open();
    options.actions[0].onPress();
    mockMutate.mock.calls[0][1].onError(new BulletinError('duplicate'));
    expect(alert).toHaveBeenCalledWith('You have already reported this.');
    alert.mockRestore();
  });

  it('meldet andere Fehler beim Melden allgemein', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const options = await open();
    options.actions[0].onPress();
    mockMutate.mock.calls[0][1].onError(new Error('netz'));
    expect(alert).toHaveBeenCalledWith('The report could not be sent. Please try again.');
    alert.mockRestore();
  });

  it('fragt vor dem Blockieren nach und blockiert erst nach Bestätigung', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const options = await open();

    options.actions[4].onPress();
    expect(alert).toHaveBeenCalledWith('Block Jonas Fels?', expect.any(String), expect.any(Array));
    expect(mockBlock).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0][2] ?? [];
    expect(buttons.find((button) => button.style === 'cancel')?.text).toBe('Cancel');
    buttons.find((button) => button.style === 'destructive')?.onPress?.();
    expect(mockBlock).toHaveBeenCalledWith('u9', expect.any(Object));

    mockBlock.mock.calls[0][1].onSuccess();
    expect(alert).toHaveBeenLastCalledWith('Jonas Fels is blocked.');
    alert.mockRestore();
  });

  it('meldet, wenn das Blockieren scheitert', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const options = await open();
    options.actions[4].onPress();
    (alert.mock.calls[0][2] ?? []).find((button) => button.style === 'destructive')?.onPress?.();
    mockBlock.mock.calls[0][1].onError(new Error('netz'));
    expect(alert).toHaveBeenLastCalledWith('The user could not be blocked. Please try again.');
    alert.mockRestore();
  });
});
