import { fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import ComposeScreen from '@/app/(app)/community/board/compose';
import { bulletinPost, bulletinReply } from '@/test/community-fixtures';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';

import { BulletinError } from '../bulletin/bulletin';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('@/features/flags/queries', () => ({ useFeatureFlag: () => ({ enabled: true, isLoading: false }) }));

const mockCreatePost = jest.fn();
const mockUpdatePost = jest.fn();
const mockCreateReply = jest.fn();
let mockEditing: { data: ReturnType<typeof bulletinPost> | null | undefined; isLoading: boolean };
let mockReplies: { data?: ReturnType<typeof bulletinReply>[]; isLoading: boolean };

jest.mock('@/features/community/bulletin/queries', () => ({
  useBulletinPost: () => mockEditing,
  useReplies: () => mockReplies,
  useCreatePost: () => ({ mutate: mockCreatePost, isPending: false }),
  useUpdatePost: () => ({ mutate: mockUpdatePost, isPending: false }),
  useCreateReply: () => ({ mutate: mockCreateReply, isPending: false }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  routerMock.params.current = {};
  mockEditing = { data: undefined, isLoading: false };
  mockReplies = { data: undefined, isLoading: false };
});

describe('ComposeScreen: neuer Beitrag', () => {
  it('verlangt einen Text', async () => {
    await renderScreen(<ComposeScreen />);
    await fireEvent.press(screen.getByLabelText('Post'));
    expect(screen.getByText('Please write something.')).toBeTruthy();
    expect(mockCreatePost).not.toHaveBeenCalled();
  });

  it('lehnt mehr als 500 Zeichen ab und zeigt den Zähler', async () => {
    await renderScreen(<ComposeScreen />);
    expect(screen.getByText('0 of 500 characters')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('field-content'), 'a'.repeat(501));
    expect(screen.getByText('501 of 500 characters')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Post'));
    expect(screen.getByText('A post can have at most 500 characters.')).toBeTruthy();
    expect(mockCreatePost).not.toHaveBeenCalled();
  });

  it('löscht die Fehlermeldung, sobald weitergeschrieben wird', async () => {
    await renderScreen(<ComposeScreen />);
    await fireEvent.press(screen.getByLabelText('Post'));
    expect(screen.getByText('Please write something.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('field-content'), 'Hallo');
    expect(screen.queryByText('Please write something.')).toBeNull();
  });

  it('veröffentlicht mit Schlagwort und schließt den Bildschirm', async () => {
    await renderScreen(<ComposeScreen />);
    await fireEvent.changeText(screen.getByTestId('field-content'), '  Wer geht im Januar mit?  ');
    await fireEvent.press(screen.getByLabelText('Trip planning'));
    await fireEvent.press(screen.getByLabelText('Post'));

    expect(mockCreatePost).toHaveBeenCalledWith({ content: 'Wer geht im Januar mit?', tag: 'trip_planning' }, expect.any(Object));
    mockCreatePost.mock.calls[0][1].onSuccess();
    expect(routerMock.router.back).toHaveBeenCalled();
  });

  it('nimmt das Schlagwort zurück, wenn man es noch einmal antippt', async () => {
    await renderScreen(<ComposeScreen />);
    await fireEvent.changeText(screen.getByTestId('field-content'), 'Hallo');
    await fireEvent.press(screen.getByLabelText('Trade'));
    await fireEvent.press(screen.getByLabelText('Trade'));
    await fireEvent.press(screen.getByLabelText('Post'));
    expect(mockCreatePost).toHaveBeenCalledWith({ content: 'Hallo', tag: null }, expect.any(Object));
  });

  it.each([
    ['banned', 'You are currently banned from the board.'],
    ['rateLimit', "You have reached today's limit. Please try again tomorrow."],
    ['duplicate', 'You already posted this.'],
  ] as const)('erklärt die Ablehnung "%s"', async (kind, message) => {
    await renderScreen(<ComposeScreen />);
    await fireEvent.changeText(screen.getByTestId('field-content'), 'Hallo');
    await fireEvent.press(screen.getByLabelText('Post'));
    await mockCreatePost.mock.calls[0][1].onError(new BulletinError(kind));
    expect(await screen.findByText(message)).toBeTruthy();
    expect(routerMock.router.back).not.toHaveBeenCalled();
  });

  it('meldet andere Fehler allgemein', async () => {
    await renderScreen(<ComposeScreen />);
    await fireEvent.changeText(screen.getByTestId('field-content'), 'Hallo');
    await fireEvent.press(screen.getByLabelText('Post'));
    await mockCreatePost.mock.calls[0][1].onError(new Error('netz'));
    expect(await screen.findByText('Your post could not be saved. Please try again.')).toBeTruthy();
  });

  it('schließt ohne Rückfrage, wenn nichts geschrieben wurde', async () => {
    await renderScreen(<ComposeScreen />);
    await fireEvent.press(screen.getByLabelText('Cancel'));
    expect(routerMock.router.back).toHaveBeenCalled();
  });

  it('fragt vor dem Verwerfen eines Entwurfs nach', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderScreen(<ComposeScreen />);
    await fireEvent.changeText(screen.getByTestId('field-content'), 'Halb fertig');
    await fireEvent.press(screen.getByLabelText('Cancel'));
    expect(alert).toHaveBeenCalledTimes(1);
    expect(routerMock.router.back).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0][2] ?? [];
    buttons.find((button) => button.style === 'destructive')?.onPress?.();
    expect(routerMock.router.back).toHaveBeenCalled();
    alert.mockRestore();
  });
});

describe('ComposeScreen: Beitrag ändern', () => {
  beforeEach(() => {
    routerMock.params.current = { id: 'p1' };
    mockEditing = { data: bulletinPost({ id: 'p1', content: 'Alter Text', tag: 'trade' }), isLoading: false };
  });

  it('füllt Text und Schlagwort vor und weist auf die Frist hin', async () => {
    await renderScreen(<ComposeScreen />);
    expect(screen.getByDisplayValue('Alter Text')).toBeTruthy();
    expect(screen.getByText('You can edit a post for 15 minutes after publishing.')).toBeTruthy();
    expect(screen.getByLabelText('Trade').props.accessibilityState.selected).toBe(true);
  });

  it('speichert die Änderung', async () => {
    await renderScreen(<ComposeScreen />);
    await fireEvent.changeText(screen.getByTestId('field-content'), 'Neuer Text');
    await fireEvent.press(screen.getByLabelText('Other'));
    await fireEvent.press(screen.getByLabelText('Post'));

    expect(mockUpdatePost).toHaveBeenCalledWith({ id: 'p1', input: { content: 'Neuer Text', tag: 'other' } }, expect.any(Object));
    expect(mockCreatePost).not.toHaveBeenCalled();
  });

  it('erklärt, wenn die 15 Minuten vorbei sind', async () => {
    await renderScreen(<ComposeScreen />);
    await fireEvent.changeText(screen.getByTestId('field-content'), 'Neuer Text');
    await fireEvent.press(screen.getByLabelText('Post'));
    await mockUpdatePost.mock.calls[0][1].onError(new BulletinError('editWindowExpired'));
    expect(await screen.findByText('This post can no longer be edited. The 15 minutes are over.')).toBeTruthy();
  });

  it('sagt, wenn der Beitrag nicht (mehr) da ist', async () => {
    mockEditing = { data: null, isLoading: false };
    await renderScreen(<ComposeScreen />);
    expect(screen.getByText('Post not found')).toBeTruthy();
  });

  it('zeigt Platzhalter, solange der Beitrag lädt', async () => {
    mockEditing = { data: undefined, isLoading: true };
    await renderScreen(<ComposeScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
  });
});

describe('ComposeScreen: antworten', () => {
  it('antwortet auf den Beitrag, ohne Schlagwort-Auswahl', async () => {
    routerMock.params.current = { postId: 'p1' };
    await renderScreen(<ComposeScreen />);
    expect(screen.queryByTestId('tag-chips')).toBeNull();
    expect(screen.queryByTestId('replying-to')).toBeNull();

    await fireEvent.changeText(screen.getByTestId('field-content'), 'Gute Frage!');
    await fireEvent.press(screen.getByLabelText('Send'));
    expect(mockCreateReply).toHaveBeenCalledWith({ postId: 'p1', content: 'Gute Frage!', parent: null }, expect.any(Object));
    mockCreateReply.mock.calls[0][1].onSuccess();
    expect(routerMock.router.back).toHaveBeenCalled();
  });

  it('antwortet auf eine Antwort und nennt, wem', async () => {
    routerMock.params.current = { postId: 'p1', parentId: 'r1' };
    const parent = bulletinReply({ id: 'r1', authorName: 'Jonas Fels' });
    mockReplies = { data: [parent], isLoading: false };
    await renderScreen(<ComposeScreen />);
    expect(screen.getByText('Replying to Jonas Fels')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('field-content'), 'Danke!');
    await fireEvent.press(screen.getByLabelText('Send'));
    expect(mockCreateReply).toHaveBeenCalledWith({ postId: 'p1', content: 'Danke!', parent }, expect.any(Object));
  });

  it('antwortet auf den Beitrag, wenn die Antwort inzwischen gelöscht wurde', async () => {
    routerMock.params.current = { postId: 'p1', parentId: 'weg' };
    mockReplies = { data: [], isLoading: false };
    await renderScreen(<ComposeScreen />);
    await fireEvent.changeText(screen.getByTestId('field-content'), 'Hallo');
    await fireEvent.press(screen.getByLabelText('Send'));
    expect(mockCreateReply).toHaveBeenCalledWith({ postId: 'p1', content: 'Hallo', parent: null }, expect.any(Object));
  });

  it('verlangt auch hier einen Text', async () => {
    routerMock.params.current = { postId: 'p1' };
    await renderScreen(<ComposeScreen />);
    await fireEvent.press(screen.getByLabelText('Send'));
    expect(screen.getByText('Please write something.')).toBeTruthy();
    expect(mockCreateReply).not.toHaveBeenCalled();
  });
});
