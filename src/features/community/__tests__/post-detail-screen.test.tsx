import { fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import PostDetailScreen from '@/app/(app)/community/board/[id]';
import { bulletinPost, bulletinReply, minutesAgo } from '@/test/community-fixtures';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'me' }));
jest.mock('@/features/flags/queries', () => ({ useFeatureFlag: () => ({ enabled: true, isLoading: false }) }));

const mockModerate = jest.fn();
jest.mock('@/features/community/moderation', () => ({ useModeration: () => mockModerate }));

let mockBlocked = new Set<string>();
jest.mock('@/features/community/blocks', () => ({ useBlockedUserIds: () => ({ blocked: mockBlocked, isLoading: false }) }));

const mockDeletePost = jest.fn();
const mockDeleteReply = jest.fn();
const mockRefetchReplies = jest.fn();
let mockPost: { data: ReturnType<typeof bulletinPost> | null | undefined; isLoading: boolean };
let mockReplies: { data?: ReturnType<typeof bulletinReply>[]; isLoading: boolean; isError: boolean };

jest.mock('@/features/community/bulletin/queries', () => ({
  useBulletinPost: () => mockPost,
  useReplies: () => ({ ...mockReplies, refetch: mockRefetchReplies }),
  useDeletePost: () => ({ mutate: mockDeletePost }),
  useDeleteReply: () => ({ mutate: mockDeleteReply }),
}));

const othersPost = bulletinPost({ id: 'p1', authorId: 'u2', content: 'Welche Isomatte für den Winter?', createdAt: minutesAgo(60) });

beforeEach(() => {
  jest.clearAllMocks();
  mockBlocked = new Set();
  routerMock.params.current = { id: 'p1' };
  mockPost = { data: othersPost, isLoading: false };
  mockReplies = {
    data: [
      bulletinReply({ id: 'r2', content: 'Zweite Antwort', authorName: 'Anna', authorId: 'u4', createdAt: minutesAgo(20) }),
      bulletinReply({ id: 'r1', content: 'Erste Antwort', authorName: 'Jonas Fels', authorId: 'u3', createdAt: minutesAgo(40) }),
      bulletinReply({ id: 'r1a', content: 'Antwort auf die erste', authorName: 'Ich', authorId: 'me', parentReplyId: 'r1', depth: 2, createdAt: minutesAgo(30) }),
    ],
    isLoading: false,
    isError: false,
  };
});

/** Reihenfolge der Antworten auf dem Bildschirm. */
const replyOrder = () => screen.getAllByTestId(/^reply-r/).filter((node) => /^reply-r[0-9a-z]+$/.test(node.props.testID)).map((node) => node.props.testID);

describe('PostDetailScreen', () => {
  it('zeigt den Beitrag mit Verfasser und Schlagwort', async () => {
    await renderScreen(<PostDetailScreen />);
    expect(screen.getByText('Welche Isomatte für den Winter?')).toBeTruthy();
    expect(screen.getByText('Mira Berg')).toBeTruthy();
    expect(screen.getByText('Question')).toBeTruthy();
    expect(screen.getByText('Replies')).toBeTruthy();
  });

  it('ordnet die Antworten: älteste zuerst, Antworten auf Antworten direkt darunter', async () => {
    await renderScreen(<PostDetailScreen />);
    expect(replyOrder()).toEqual(['reply-r1', 'reply-r1a', 'reply-r2']);
  });

  it('beantwortet den Beitrag über den Antworten-Knopf', async () => {
    await renderScreen(<PostDetailScreen />);
    await fireEvent.press(screen.getByTestId('reply-to-post'));
    expect(routerMock.router.push).toHaveBeenCalledWith({ pathname: '/community/board/compose', params: { postId: 'p1' } });
  });

  it('beantwortet eine Antwort', async () => {
    await renderScreen(<PostDetailScreen />);
    await fireEvent.press(screen.getByTestId('reply-to-r1'));
    expect(routerMock.router.push).toHaveBeenCalledWith({ pathname: '/community/board/compose', params: { postId: 'p1', parentId: 'r1' } });
  });

  it('meldet einen fremden Beitrag', async () => {
    await renderScreen(<PostDetailScreen />);
    expect(screen.queryByLabelText('Delete')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Report'));
    expect(mockModerate).toHaveBeenCalledWith({ type: 'post', id: 'p1', authorId: 'u2', authorName: 'Mira Berg' });
  });

  it('meldet eine fremde Antwort über ihre Optionen', async () => {
    await renderScreen(<PostDetailScreen />);
    await fireEvent.press(screen.getByTestId('reply-options-r2'));
    expect(mockModerate).toHaveBeenCalledWith({ type: 'reply', id: 'r2', authorId: 'u4', authorName: 'Anna' });
  });

  it('löscht die eigene Antwort erst nach Bestätigung', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderScreen(<PostDetailScreen />);
    await fireEvent.press(screen.getByTestId('reply-options-r1a'));

    expect(mockModerate).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith('Delete this reply?', undefined, expect.any(Array));
    expect(mockDeleteReply).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0][2] ?? [];
    buttons.find((button) => button.style === 'destructive')?.onPress?.();
    expect(mockDeleteReply).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1a' }), expect.any(Object));
    mockDeleteReply.mock.calls[0][1].onError();
    expect(alert).toHaveBeenLastCalledWith('The reply could not be deleted. Please try again.');
    alert.mockRestore();
  });

  describe('eigener Beitrag', () => {
    it('bietet Ändern und Löschen innerhalb der ersten 15 Minuten an', async () => {
      mockPost = { data: bulletinPost({ id: 'p1', authorId: 'me', createdAt: minutesAgo(5) }), isLoading: false };
      await renderScreen(<PostDetailScreen />);
      expect(screen.queryByLabelText('Report')).toBeNull();

      await fireEvent.press(screen.getByLabelText('Edit'));
      expect(routerMock.router.push).toHaveBeenCalledWith({ pathname: '/community/board/compose', params: { id: 'p1' } });
      expect(screen.getByLabelText('Delete')).toBeTruthy();
      expect(screen.getByText('You')).toBeTruthy();
    });

    it('bietet danach nur noch Löschen an', async () => {
      mockPost = { data: bulletinPost({ id: 'p1', authorId: 'me', createdAt: minutesAgo(16) }), isLoading: false };
      await renderScreen(<PostDetailScreen />);
      expect(screen.queryByLabelText('Edit')).toBeNull();
      expect(screen.getByLabelText('Delete')).toBeTruthy();
    });

    it('löscht erst nach Bestätigung und geht dann zurück', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      mockPost = { data: bulletinPost({ id: 'p1', authorId: 'me', createdAt: minutesAgo(5) }), isLoading: false };
      await renderScreen(<PostDetailScreen />);

      await fireEvent.press(screen.getByLabelText('Delete'));
      expect(alert).toHaveBeenCalledWith('Delete this post?', 'The post and its replies disappear from the board.', expect.any(Array));
      expect(mockDeletePost).not.toHaveBeenCalled();

      const buttons = alert.mock.calls[0][2] ?? [];
      buttons.find((button) => button.style === 'destructive')?.onPress?.();
      expect(mockDeletePost).toHaveBeenCalledWith('p1', expect.any(Object));
      mockDeletePost.mock.calls[0][1].onSuccess();
      expect(routerMock.router.back).toHaveBeenCalled();
      alert.mockRestore();
    });

    it('meldet, wenn das Löschen scheitert', async () => {
      const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
      mockPost = { data: bulletinPost({ id: 'p1', authorId: 'me', createdAt: minutesAgo(5) }), isLoading: false };
      await renderScreen(<PostDetailScreen />);
      await fireEvent.press(screen.getByLabelText('Delete'));
      const buttons = alert.mock.calls[0][2] ?? [];
      buttons.find((button) => button.style === 'destructive')?.onPress?.();
      mockDeletePost.mock.calls[0][1].onError();
      expect(alert).toHaveBeenLastCalledWith('The post could not be deleted. Please try again.');
      alert.mockRestore();
    });
  });

  it('blendet Antworten blockierter Nutzer aus; Antworten darauf rücken auf die erste Ebene', async () => {
    mockBlocked = new Set(['u3']);
    await renderScreen(<PostDetailScreen />);
    expect(screen.queryByText('Erste Antwort')).toBeNull();
    expect(replyOrder()).toEqual(['reply-r1a', 'reply-r2']);
  });

  it('behandelt den Beitrag eines blockierten Nutzers wie einen gelöschten', async () => {
    mockBlocked = new Set(['u2']);
    await renderScreen(<PostDetailScreen />);
    expect(screen.getByText('Post not found')).toBeTruthy();
    expect(screen.queryByText('Welche Isomatte für den Winter?')).toBeNull();
  });

  it('sagt, dass es noch keine Antworten gibt', async () => {
    mockReplies = { data: [], isLoading: false, isError: false };
    await renderScreen(<PostDetailScreen />);
    expect(screen.getByText('No replies yet. Start the conversation.')).toBeTruthy();
  });

  it('zeigt Platzhalter für die Antworten beim Laden', async () => {
    mockReplies = { data: undefined, isLoading: true, isError: false };
    await renderScreen(<PostDetailScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
    expect(screen.getByText('Welche Isomatte für den Winter?')).toBeTruthy();
  });

  it('lässt Antworten bei einem Fehler neu laden, ohne den Beitrag zu verstecken', async () => {
    mockReplies = { data: undefined, isLoading: false, isError: true };
    await renderScreen(<PostDetailScreen />);
    expect(screen.getByText('Welche Isomatte für den Winter?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Replies could not be loaded. Tap to try again.'));
    expect(mockRefetchReplies).toHaveBeenCalled();
  });

  it('zeigt Platzhalter, solange der Beitrag lädt', async () => {
    mockPost = { data: undefined, isLoading: true };
    await renderScreen(<PostDetailScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
  });

  it('sagt, wenn der Beitrag nicht mehr da ist, und führt zurück', async () => {
    mockPost = { data: null, isLoading: false };
    await renderScreen(<PostDetailScreen />);
    expect(screen.getByText('Post not found')).toBeTruthy();
    await fireEvent.press(screen.getByText('Back'));
    expect(routerMock.router.back).toHaveBeenCalled();
  });
});
