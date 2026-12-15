import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { bulletinReply, postRow, replyRow } from '@/test/community-fixtures';

import { BulletinError } from '../bulletin';
import {
  bulletinKeys,
  fetchPostsPage,
  fetchReplies,
  useBulletinPost,
  useBulletinPosts,
  useCreatePost,
  useCreateReply,
  useDeletePost,
  useDeleteReply,
  useReportContent,
  useUpdatePost,
} from '../queries';

jest.mock('@/features/auth/use-user-id', () => ({ useUserId: () => 'u1' }));

type Result = { data: unknown; error: unknown };
const mockResults: Record<string, Result[]> = {};
const mockRpcResults: Record<string, Result> = {};
const mockCalls: { table: string; method: string; args: unknown[] }[] = [];
const mockRpcCalls: { name: string; args: unknown }[] = [];

jest.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const method of ['select', 'insert', 'update', 'eq', 'order', 'range', 'limit', 'lt', 'textSearch', 'single', 'maybeSingle']) {
        chain[method] = (...args: unknown[]) => {
          mockCalls.push({ table, method, args });
          return chain;
        };
      }
      chain.then = (resolve: (value: Result) => unknown) => resolve(mockResults[table]?.shift() ?? { data: null, error: null });
      return chain;
    },
    rpc: (name: string, args: unknown) => {
      mockRpcCalls.push({ name, args });
      // Ohne Vorgabe darf der Nutzer schreiben: nicht gesperrt, Limit nicht erreicht, keine Dublette.
      return Promise.resolve(mockRpcResults[name] ?? { data: name !== 'is_user_bulletin_banned', error: null });
    },
  },
}));

const clients: QueryClient[] = [];

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  clients.push(client);
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return { client, wrapper, invalidate };
}

const callsOn = (table: string, method: string) => mockCalls.filter((call) => call.table === table && call.method === method);

beforeEach(() => {
  mockCalls.length = 0;
  mockRpcCalls.length = 0;
  for (const key of Object.keys(mockResults)) delete mockResults[key];
  for (const key of Object.keys(mockRpcResults)) delete mockRpcResults[key];
});

afterEach(() => {
  for (const client of clients.splice(0)) client.clear();
});

describe('fetchPostsPage', () => {
  const rows = (count: number, start = 0) =>
    Array.from({ length: count }, (_, i) => postRow({ id: `p${start + i}`, created_at: `2026-12-15T10:${String(59 - start - i).padStart(2, '0')}:00Z` }));

  it('fragt die View der Beiträge ohne Archiviertes, neueste zuerst, mit einer Zeile Reserve', async () => {
    mockResults.v_bulletin_posts_with_author = [{ data: rows(3), error: null }];
    const page = await fetchPostsPage({ tag: null, search: '' }, null);

    expect(page.posts.map((post) => post.id)).toEqual(['p0', 'p1', 'p2']);
    expect(page.nextCursor).toBeNull();
    expect(callsOn('v_bulletin_posts_with_author', 'eq').map((call) => call.args)).toEqual([['is_archived', false]]);
    expect(callsOn('v_bulletin_posts_with_author', 'order')[0].args).toEqual(['created_at', { ascending: false }]);
    expect(callsOn('v_bulletin_posts_with_author', 'limit')[0].args).toEqual([21]);
    expect(callsOn('v_bulletin_posts_with_author', 'lt')).toHaveLength(0);
  });

  it('schneidet die Reservezeile ab und liefert den Zeitstempel des letzten Beitrags als Cursor', async () => {
    mockResults.v_bulletin_posts_with_author = [{ data: rows(21), error: null }];
    const page = await fetchPostsPage({ tag: null, search: '' }, null);
    expect(page.posts).toHaveLength(20);
    expect(page.nextCursor).toBe(page.posts[19].createdAt);
  });

  it('setzt Schlagwort, Volltextsuche und Cursor als Filter', async () => {
    mockResults.v_bulletin_posts_with_author = [{ data: [], error: null }];
    await fetchPostsPage({ tag: 'trade', search: '  isomatte winter ' }, '2026-12-15T09:00:00Z');

    const calls = mockCalls.map((call) => [call.method, ...call.args]);
    expect(calls).toContainEqual(['eq', 'tag', 'trade']);
    expect(calls).toContainEqual(['textSearch', 'content_tsvector', 'isomatte winter', { type: 'websearch', config: 'english' }]);
    expect(calls).toContainEqual(['lt', 'created_at', '2026-12-15T09:00:00Z']);
  });

  it('ignoriert eine Suche aus Leerzeichen', async () => {
    mockResults.v_bulletin_posts_with_author = [{ data: [], error: null }];
    await fetchPostsPage({ tag: null, search: '   ' }, null);
    expect(callsOn('v_bulletin_posts_with_author', 'textSearch')).toHaveLength(0);
  });

  it('wirft den Fehler der Datenbank weiter', async () => {
    mockResults.v_bulletin_posts_with_author = [{ data: null, error: { message: 'kaputt' } }];
    await expect(fetchPostsPage({ tag: null, search: '' }, null)).rejects.toEqual({ message: 'kaputt' });
  });
});

describe('useBulletinPosts', () => {
  it('lädt die erste Seite und hängt mit fetchNextPage die nächste an', async () => {
    const { wrapper } = setup();
    const first = Array.from({ length: 21 }, (_, i) => postRow({ id: `a${i}`, created_at: `2026-12-15T10:${String(59 - i).padStart(2, '0')}:00Z` }));
    mockResults.v_bulletin_posts_with_author = [
      { data: first, error: null },
      { data: [postRow({ id: 'b0', created_at: '2026-12-14T10:00:00Z' })], error: null },
    ];

    const { result } = await renderHook(() => useBulletinPosts({ tag: null, search: '' }), { wrapper });
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(1));
    expect(result.current.hasNextPage).toBe(true);

    await act(async () => {
      await result.current.fetchNextPage();
    });
    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
    expect(result.current.data?.pages.flatMap((page) => page.posts)).toHaveLength(21);
    expect(result.current.hasNextPage).toBe(false);
    expect(callsOn('v_bulletin_posts_with_author', 'lt')[0].args).toEqual(['created_at', first[19].created_at]);
  });
});

describe('useBulletinPost', () => {
  it('lädt einen Beitrag und liefert null, wenn er nicht (mehr) sichtbar ist', async () => {
    const { wrapper } = setup();
    mockResults.v_bulletin_posts_with_author = [{ data: postRow({ id: 'p9' }), error: null }];
    const found = await renderHook(() => useBulletinPost('p9'), { wrapper });
    await waitFor(() => expect(found.result.current.data?.id).toBe('p9'));

    mockResults.v_bulletin_posts_with_author = [{ data: null, error: null }];
    const missing = await renderHook(() => useBulletinPost('weg'), { wrapper });
    await waitFor(() => expect(missing.result.current.isSuccess).toBe(true));
    expect(missing.result.current.data).toBeNull();
  });

  it('fragt nichts ohne Kennung', async () => {
    const { wrapper } = setup();
    const { result } = await renderHook(() => useBulletinPost(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
    expect(mockCalls).toHaveLength(0);
  });
});

describe('fetchReplies', () => {
  it('lädt die Antworten eines Beitrags, älteste zuerst, und überspringt unlesbare Zeilen', async () => {
    mockResults.v_bulletin_replies_with_author = [{ data: [replyRow(), { kaputt: true }], error: null }];
    const replies = await fetchReplies('p1');
    expect(replies).toHaveLength(1);
    expect(callsOn('v_bulletin_replies_with_author', 'eq')[0].args).toEqual(['post_id', 'p1']);
    expect(callsOn('v_bulletin_replies_with_author', 'order')[0].args).toEqual(['created_at', { ascending: true }]);
    expect(callsOn('v_bulletin_replies_with_author', 'range')[0].args).toEqual([0, 999]);
  });
});

describe('useCreatePost', () => {
  it('prüft Sperre, Limit und Dublette und legt den Beitrag dann an', async () => {
    const { wrapper, invalidate } = setup();
    mockRpcResults.is_user_bulletin_banned = { data: false, error: null };
    mockResults.bulletin_posts = [{ data: { id: 'neu' }, error: null }];

    const { result } = await renderHook(() => useCreatePost(), { wrapper });
    let id: string | undefined;
    await act(async () => {
      id = await result.current.mutateAsync({ content: 'Hallo', tag: 'question' });
    });

    expect(id).toBe('neu');
    expect(mockRpcCalls).toEqual([
      { name: 'is_user_bulletin_banned', args: { p_user_id: 'u1' } },
      { name: 'check_bulletin_rate_limit', args: { p_user_id: 'u1', p_action_type: 'post' } },
      { name: 'check_duplicate_bulletin_post', args: { p_user_id: 'u1', p_content: 'Hallo' } },
    ]);
    expect(callsOn('bulletin_posts', 'insert')[0].args).toEqual([{ author_id: 'u1', content: 'Hallo', tag: 'question' }]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: bulletinKeys.postsRoot('u1') });
  });

  it.each([
    ['gesperrt', { is_user_bulletin_banned: { data: true, error: null } }, 'banned'],
    ['Tageslimit', { check_bulletin_rate_limit: { data: false, error: null } }, 'rateLimit'],
    ['Dublette', { check_duplicate_bulletin_post: { data: false, error: null } }, 'duplicate'],
  ])('lehnt ab, wenn %s, und schreibt nichts', async (_name, rpc, kind) => {
    const { wrapper } = setup();
    Object.assign(mockRpcResults, rpc);
    const { result } = await renderHook(() => useCreatePost(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ content: 'Hallo', tag: null })).rejects.toMatchObject({ kind });
    });
    expect(callsOn('bulletin_posts', 'insert')).toHaveLength(0);
  });

  it('reicht Fehler der Datenbank beim Anlegen weiter', async () => {
    const { wrapper } = setup();
    mockResults.bulletin_posts = [{ data: null, error: { message: 'rls' } }];
    const { result } = await renderHook(() => useCreatePost(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ content: 'Hallo', tag: null })).rejects.toEqual({ message: 'rls' });
    });
  });
});

describe('useUpdatePost', () => {
  it('ändert den eigenen Beitrag, wenn das Fenster offen ist', async () => {
    const { wrapper, invalidate } = setup();
    mockRpcResults.can_edit_bulletin_post = { data: true, error: null };
    const { result } = await renderHook(() => useUpdatePost(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ id: 'p1', input: { content: 'Neu', tag: 'trade' } });
    });

    expect(mockRpcCalls[0]).toEqual({ name: 'can_edit_bulletin_post', args: { p_post_id: 'p1', p_user_id: 'u1' } });
    const update = callsOn('bulletin_posts', 'update')[0].args[0] as Record<string, unknown>;
    expect(update).toMatchObject({ content: 'Neu', tag: 'trade' });
    expect(callsOn('bulletin_posts', 'eq').map((call) => call.args)).toEqual([
      ['id', 'p1'],
      ['author_id', 'u1'],
    ]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: bulletinKeys.post('u1', 'p1') });
  });

  it('lehnt ab, wenn die 15 Minuten vorbei sind', async () => {
    const { wrapper } = setup();
    mockRpcResults.can_edit_bulletin_post = { data: false, error: null };
    const { result } = await renderHook(() => useUpdatePost(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ id: 'p1', input: { content: 'Neu', tag: null } })).rejects.toMatchObject({ kind: 'editWindowExpired' });
    });
    expect(callsOn('bulletin_posts', 'update')).toHaveLength(0);
  });
});

describe('useDeletePost', () => {
  it('setzt is_deleted nur für den eigenen Beitrag und räumt Beitrag und Antworten aus dem Zwischenspeicher', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(bulletinKeys.post('u1', 'p1'), { id: 'p1' });
    client.setQueryData(bulletinKeys.replies('u1', 'p1'), []);
    const { result } = await renderHook(() => useDeletePost(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync('p1');
    });

    expect(callsOn('bulletin_posts', 'update')[0].args).toEqual([{ is_deleted: true }]);
    expect(callsOn('bulletin_posts', 'eq').map((call) => call.args)).toEqual([
      ['id', 'p1'],
      ['author_id', 'u1'],
    ]);
    expect(client.getQueryData(bulletinKeys.post('u1', 'p1'))).toBeUndefined();
    expect(client.getQueryData(bulletinKeys.replies('u1', 'p1'))).toBeUndefined();
  });
});

describe('useCreateReply', () => {
  it('antwortet auf den Beitrag mit Tiefe 1 und prüft Sperre und Limit (ohne Dublettenprüfung)', async () => {
    const { wrapper, invalidate } = setup();
    const { result } = await renderHook(() => useCreateReply(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ postId: 'p1', content: 'Ja', parent: null });
    });

    expect(mockRpcCalls.map((call) => call.name)).toEqual(['is_user_bulletin_banned', 'check_bulletin_rate_limit']);
    expect(mockRpcCalls[1].args).toEqual({ p_user_id: 'u1', p_action_type: 'reply' });
    expect(callsOn('bulletin_replies', 'insert')[0].args).toEqual([{ post_id: 'p1', author_id: 'u1', parent_reply_id: null, content: 'Ja', depth: 1 }]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: bulletinKeys.replies('u1', 'p1') });
  });

  it('begrenzt die Tiefe einer Antwort auf eine Antwort auf 2', async () => {
    const { wrapper } = setup();
    const { result } = await renderHook(() => useCreateReply(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ postId: 'p1', content: 'a', parent: bulletinReply({ id: 'r1', depth: 1 }) });
      await result.current.mutateAsync({ postId: 'p1', content: 'b', parent: bulletinReply({ id: 'r2', depth: 2, parentReplyId: 'r1' }) });
    });
    const inserted = callsOn('bulletin_replies', 'insert').map((call) => call.args[0]);
    expect(inserted).toEqual([
      { post_id: 'p1', author_id: 'u1', parent_reply_id: 'r1', content: 'a', depth: 2 },
      { post_id: 'p1', author_id: 'u1', parent_reply_id: 'r2', content: 'b', depth: 2 },
    ]);
  });

  it('lehnt ab, wenn der Nutzer gesperrt ist', async () => {
    const { wrapper } = setup();
    mockRpcResults.is_user_bulletin_banned = { data: true, error: null };
    const { result } = await renderHook(() => useCreateReply(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ postId: 'p1', content: 'Ja', parent: null })).rejects.toBeInstanceOf(BulletinError);
    });
    expect(callsOn('bulletin_replies', 'insert')).toHaveLength(0);
  });
});

describe('useDeleteReply', () => {
  it('setzt is_deleted für die eigene Antwort und lädt die Antworten neu', async () => {
    const { wrapper, invalidate } = setup();
    const { result } = await renderHook(() => useDeleteReply(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(bulletinReply({ id: 'r1', postId: 'p1' }));
    });
    expect(callsOn('bulletin_replies', 'update')[0].args).toEqual([{ is_deleted: true }]);
    expect(callsOn('bulletin_replies', 'eq').map((call) => call.args)).toEqual([
      ['id', 'r1'],
      ['author_id', 'u1'],
    ]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: bulletinKeys.replies('u1', 'p1') });
  });
});

describe('useReportContent', () => {
  it('legt eine Meldung mit Grund an', async () => {
    const { wrapper } = setup();
    const { result } = await renderHook(() => useReportContent(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ targetType: 'post', targetId: 'p1', reason: 'spam' });
    });
    expect(callsOn('bulletin_reports', 'insert')[0].args).toEqual([{ reporter_id: 'u1', target_type: 'post', target_id: 'p1', reason: 'spam', details: null }]);
  });

  it('übernimmt Details ohne Leerraum an den Rändern', async () => {
    const { wrapper } = setup();
    const { result } = await renderHook(() => useReportContent(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ targetType: 'reply', targetId: 'r1', reason: 'other', details: '  Werbung  ' });
    });
    expect(callsOn('bulletin_reports', 'insert')[0].args[0]).toMatchObject({ target_type: 'reply', details: 'Werbung' });
  });

  it('erkennt eine doppelte Meldung am Fehlercode 23505', async () => {
    const { wrapper } = setup();
    mockResults.bulletin_reports = [{ data: null, error: { code: '23505', message: 'duplicate key' } }];
    const { result } = await renderHook(() => useReportContent(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ targetType: 'post', targetId: 'p1', reason: 'spam' })).rejects.toMatchObject({ kind: 'duplicate' });
    });
  });

  it('reicht andere Fehler unverändert weiter', async () => {
    const { wrapper } = setup();
    mockResults.bulletin_reports = [{ data: null, error: { code: '42501', message: 'rls' } }];
    const { result } = await renderHook(() => useReportContent(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ targetType: 'post', targetId: 'p1', reason: 'spam' })).rejects.toEqual({ code: '42501', message: 'rls' });
    });
  });
});
