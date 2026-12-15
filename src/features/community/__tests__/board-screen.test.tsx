import { fireEvent, screen } from '@testing-library/react-native';

import BoardScreen from '@/app/(app)/community/board/index';
import { bulletinPost, minutesAgo } from '@/test/community-fixtures';
import * as routerMock from '@/test/expo-router-mock';
import { renderScreen } from '@/test/render';

jest.mock('expo-router', () => jest.requireActual('@/test/expo-router-mock'));
jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'me' }));

let mockFlag: { enabled: boolean; isLoading: boolean };
jest.mock('@/features/flags/queries', () => ({ useFeatureFlag: () => mockFlag }));

let mockBlocked = new Set<string>();
jest.mock('@/features/community/blocks', () => ({ useBlockedUserIds: () => ({ blocked: mockBlocked, isLoading: false }) }));

const mockRefetch = jest.fn();
const mockFetchNextPage = jest.fn();
const mockUseBulletinPosts = jest.fn();
let mockQuery: Record<string, unknown>;

jest.mock('@/features/community/bulletin/queries', () => ({
  useBulletinPosts: (filter: unknown) => {
    mockUseBulletinPosts(filter);
    return { refetch: mockRefetch, fetchNextPage: mockFetchNextPage, ...mockQuery };
  },
}));

function pages(...posts: ReturnType<typeof bulletinPost>[]) {
  return { pages: [{ posts, nextCursor: null }] };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockBlocked = new Set();
  mockFlag = { enabled: true, isLoading: false };
  mockQuery = {
    data: pages(
      bulletinPost({ id: 'p1', authorName: 'Mira Berg', content: 'Welche Isomatte für den Winter?', tag: 'question', replyCount: 3, createdAt: minutesAgo(5) }),
      bulletinPost({ id: 'p2', authorId: 'me', authorName: 'Ich', content: 'Verkaufe ein Tarp', tag: 'trade', replyCount: 0, createdAt: minutesAgo(180) }),
    ),
    isLoading: false,
    isError: false,
    isRefetching: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
  };
});

describe('BoardScreen', () => {
  it('zeigt Beiträge mit Verfasser, Zeit, Schlagwort und Antworten', async () => {
    await renderScreen(<BoardScreen />);

    expect(screen.getByText('Welche Isomatte für den Winter?')).toBeTruthy();
    expect(screen.getByText('Mira Berg')).toBeTruthy();
    expect(screen.getByText('5 min ago')).toBeTruthy();
    expect(screen.getByText('3 h ago')).toBeTruthy();
    expect(screen.getByText('Replies: 3')).toBeTruthy();
    // Schlagwort als Marke am Beitrag (die Filterleiste hat dieselben Namen, deshalb mehrfach)
    expect(screen.getAllByText('Question').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('You')).toBeTruthy();
  });

  it('beschreibt einen Beitrag für VoiceOver in einem Satz', async () => {
    await renderScreen(<BoardScreen />);
    expect(screen.getByLabelText('Mira Berg, 5 min ago, Question, Welche Isomatte für den Winter?, Replies: 3')).toBeTruthy();
  });

  it('startet ohne Filter und filtert nach Schlagwort', async () => {
    await renderScreen(<BoardScreen />);
    expect(mockUseBulletinPosts).toHaveBeenLastCalledWith({ tag: null, search: '' });

    await fireEvent.press(screen.getByTestId('tag-trade'));
    expect(mockUseBulletinPosts).toHaveBeenLastCalledWith({ tag: 'trade', search: '' });

    // Zweites Tippen hebt den Filter wieder auf, "Alle" ebenso.
    await fireEvent.press(screen.getByTestId('tag-trade'));
    expect(mockUseBulletinPosts).toHaveBeenLastCalledWith({ tag: null, search: '' });
    await fireEvent.press(screen.getByTestId('tag-gear_advice'));
    await fireEvent.press(screen.getByTestId('tag-all'));
    expect(mockUseBulletinPosts).toHaveBeenLastCalledWith({ tag: null, search: '' });
  });

  it('blendet Beiträge blockierter Nutzer aus', async () => {
    mockBlocked = new Set(['u2']);
    await renderScreen(<BoardScreen />);
    expect(screen.queryByText('Welche Isomatte für den Winter?')).toBeNull();
    expect(screen.getByText('Verkaufe ein Tarp')).toBeTruthy();
  });

  it('öffnet einen Beitrag', async () => {
    await renderScreen(<BoardScreen />);
    await fireEvent.press(screen.getByTestId('post-card-p1'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/community/board/p1');
  });

  it('schreibt über die Symbolleiste einen neuen Beitrag', async () => {
    await renderScreen(<BoardScreen />);
    await fireEvent.press(screen.getByLabelText('New post'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/community/board/compose');
  });

  it('lädt beim Scrollen ans Ende die nächste Seite, solange es eine gibt', async () => {
    mockQuery = { ...mockQuery, hasNextPage: true };
    await renderScreen(<BoardScreen />);
    await fireEvent(screen.getByTestId('board-list'), 'endReached');
    expect(mockFetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('lädt nicht nach, wenn die Liste zu Ende ist', async () => {
    await renderScreen(<BoardScreen />);
    await fireEvent(screen.getByTestId('board-list'), 'endReached');
    expect(mockFetchNextPage).not.toHaveBeenCalled();
  });

  it('lädt nicht doppelt nach, solange eine Seite kommt', async () => {
    mockQuery = { ...mockQuery, hasNextPage: true, isFetchingNextPage: true };
    await renderScreen(<BoardScreen />);
    await fireEvent(screen.getByTestId('board-list'), 'endReached');
    expect(mockFetchNextPage).not.toHaveBeenCalled();
  });

  it('bietet bei einem Fehler beim Nachladen an, es erneut zu versuchen, statt endlos zu laden', async () => {
    mockQuery = { ...mockQuery, hasNextPage: true, isFetchNextPageError: true };
    await renderScreen(<BoardScreen />);
    await fireEvent(screen.getByTestId('board-list'), 'endReached');
    expect(mockFetchNextPage).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('More posts could not be loaded. Tap to try again.'));
    expect(mockFetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('zeigt beim ersten Laden Platzhalter', async () => {
    mockQuery = { ...mockQuery, data: undefined, isLoading: true };
    await renderScreen(<BoardScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
  });

  it('meldet einen Ladefehler mit Wiederholen', async () => {
    mockQuery = { ...mockQuery, data: undefined, isError: true };
    await renderScreen(<BoardScreen />);
    expect(screen.getByText('The board could not be loaded')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('behält die Liste, wenn eine Aktualisierung scheitert', async () => {
    mockQuery = { ...mockQuery, isError: true };
    await renderScreen(<BoardScreen />);
    expect(screen.getByText('Welche Isomatte für den Winter?')).toBeTruthy();
    expect(screen.queryByText('The board could not be loaded')).toBeNull();
  });

  it('lädt neu per Ziehen', async () => {
    await renderScreen(<BoardScreen />);
    await screen.getByTestId('board-list').props.refreshControl.props.onRefresh();
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('lädt zum ersten Beitrag ein, wenn noch nichts da ist', async () => {
    mockQuery = { ...mockQuery, data: pages() };
    await renderScreen(<BoardScreen />);
    expect(screen.getByText('No posts yet')).toBeTruthy();
    await fireEvent.press(screen.getByText('Write a post'));
    expect(routerMock.router.push).toHaveBeenCalledWith('/community/board/compose');
  });

  it('sagt bei leerem Ergebnis mit Filter, dass nichts passt', async () => {
    mockQuery = { ...mockQuery, data: pages() };
    await renderScreen(<BoardScreen />);
    await fireEvent.press(screen.getByTestId('tag-trade'));
    expect(screen.getByText('No matches')).toBeTruthy();
    expect(screen.queryByText('Write a post')).toBeNull();
  });

  it('wartet auf den Schalter, statt vorzeitig umzuleiten', async () => {
    mockFlag = { enabled: false, isLoading: true };
    await renderScreen(<BoardScreen />);
    expect(screen.getByLabelText('Loading...')).toBeTruthy();
    expect(screen.queryByText(/weiter-zu/)).toBeNull();
    expect(mockUseBulletinPosts).not.toHaveBeenCalled();
  });

  it('führt zur Übersicht, wenn der Bereich für den Nutzer aus ist', async () => {
    mockFlag = { enabled: false, isLoading: false };
    await renderScreen(<BoardScreen />);
    expect(screen.getByText('weiter-zu-/community')).toBeTruthy();
    expect(mockUseBulletinPosts).not.toHaveBeenCalled();
  });
});
