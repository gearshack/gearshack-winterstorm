import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/use-user-id';
import { supabase } from '@/lib/supabase/client';

import {
  BULLETIN_LIMITS,
  BulletinError,
  mapPostRow,
  mapPostRows,
  mapReplyRows,
  POST_VIEW_COLUMNS,
  REPLY_VIEW_COLUMNS,
  type BulletinPost,
  type BulletinReply,
  type PostTag,
  type ReportReason,
} from './bulletin';

export interface PostFilter {
  tag: PostTag | null;
  /** Suchtext (Volltextsuche); leer = keine Suche. */
  search: string;
}

export const bulletinKeys = {
  all: (userId: string) => ['bulletin', userId] as const,
  posts: (userId: string, filter: PostFilter) => ['bulletin', userId, 'posts', filter.tag, filter.search] as const,
  postsRoot: (userId: string) => ['bulletin', userId, 'posts'] as const,
  post: (userId: string, id: string) => ['bulletin', userId, 'post', id] as const,
  replies: (userId: string, postId: string) => ['bulletin', userId, 'replies', postId] as const,
};

export interface PostsPage {
  posts: BulletinPost[];
  /** `created_at` des letzten Beitrags, ab dem die nächste Seite beginnt; null am Ende. */
  nextCursor: string | null;
}

/** Eine Seite Beiträge, neueste zuerst (Cursor = Zeitstempel, wie in der Web-App). */
export async function fetchPostsPage(filter: PostFilter, cursor: string | null): Promise<PostsPage> {
  const limit = BULLETIN_LIMITS.pageSize;
  let query = supabase
    .from('v_bulletin_posts_with_author')
    .select(POST_VIEW_COLUMNS)
    .eq('is_archived', false)
    .order('created_at', { ascending: false })
    .limit(limit + 1);

  if (filter.tag) query = query.eq('tag', filter.tag);
  const search = filter.search.trim();
  if (search) query = query.textSearch('content_tsvector', search, { type: 'websearch', config: 'english' });
  if (cursor) query = query.lt('created_at', cursor);

  const { data, error } = await query;
  if (error) throw error;

  const posts = mapPostRows(data ?? []);
  const hasMore = posts.length > limit;
  const page = hasMore ? posts.slice(0, limit) : posts;
  return { posts: page, nextCursor: hasMore ? page[page.length - 1].createdAt : null };
}

/** Beiträge der Pinnwand mit "mehr laden" (unendliche Liste). */
export function useBulletinPosts(filter: PostFilter) {
  const userId = useUserId();
  return useInfiniteQuery({
    queryKey: bulletinKeys.posts(userId, filter),
    queryFn: ({ pageParam }) => fetchPostsPage(filter, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    staleTime: 30_000,
  });
}

export function useBulletinPost(id: string | undefined) {
  const userId = useUserId();
  return useQuery({
    queryKey: bulletinKeys.post(userId, id ?? ''),
    enabled: Boolean(id),
    queryFn: async (): Promise<BulletinPost | null> => {
      const { data, error } = await supabase.from('v_bulletin_posts_with_author').select(POST_VIEW_COLUMNS).eq('id', id as string).maybeSingle();
      if (error) throw error;
      return data ? mapPostRow(data) : null;
    },
  });
}

export async function fetchReplies(postId: string): Promise<BulletinReply[]> {
  const { data, error } = await supabase
    .from('v_bulletin_replies_with_author')
    .select(REPLY_VIEW_COLUMNS)
    .eq('post_id', postId)
    .order('created_at', { ascending: true })
    .range(0, 999);
  if (error) throw error;
  return mapReplyRows(data ?? []);
}

export function useReplies(postId: string | undefined) {
  const userId = useUserId();
  return useQuery({
    queryKey: bulletinKeys.replies(userId, postId ?? ''),
    enabled: Boolean(postId),
    queryFn: () => fetchReplies(postId as string),
  });
}

/** Sperre, Tageslimit und (bei Beiträgen) Dublettenprüfung der Datenbank-Funktionen, wie in der Web-App. */
async function assertMayWrite(userId: string, action: 'post' | 'reply', content?: string): Promise<void> {
  const banned = await supabase.rpc('is_user_bulletin_banned', { p_user_id: userId });
  if (banned.data === true) throw new BulletinError('banned');

  const allowed = await supabase.rpc('check_bulletin_rate_limit', { p_user_id: userId, p_action_type: action });
  if (allowed.error) throw allowed.error;
  if (!allowed.data) throw new BulletinError('rateLimit');

  if (action === 'post' && content !== undefined) {
    const unique = await supabase.rpc('check_duplicate_bulletin_post', { p_user_id: userId, p_content: content });
    if (unique.error) throw unique.error;
    if (!unique.data) throw new BulletinError('duplicate');
  }
}

export interface PostInput {
  content: string;
  tag: PostTag | null;
}

export function useCreatePost() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: PostInput): Promise<string> => {
      await assertMayWrite(userId, 'post', input.content);
      const { data, error } = await supabase.from('bulletin_posts').insert({ author_id: userId, content: input.content, tag: input.tag }).select('id').single();
      if (error) throw error;
      return (data as { id: string }).id;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: bulletinKeys.postsRoot(userId) }),
  });
}

/** Ändert den eigenen Beitrag, solange das Änderungsfenster offen ist (Prüfung in der Datenbank-Funktion). */
export function useUpdatePost() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: PostInput }): Promise<void> => {
      const editable = await supabase.rpc('can_edit_bulletin_post', { p_post_id: id, p_user_id: userId });
      if (editable.error) throw editable.error;
      if (editable.data !== true) throw new BulletinError('editWindowExpired');
      const { error } = await supabase
        .from('bulletin_posts')
        .update({ content: input.content, tag: input.tag, updated_at: new Date().toISOString() })
        .eq('id', id)
        .eq('author_id', userId);
      if (error) throw error;
    },
    onSuccess: (_void, { id }) => {
      void client.invalidateQueries({ queryKey: bulletinKeys.postsRoot(userId) });
      void client.invalidateQueries({ queryKey: bulletinKeys.post(userId, id) });
    },
  });
}

/** "Löschen" setzt `is_deleted` (wie im Web), der Beitrag verschwindet aus allen Ansichten. */
export function useDeletePost() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<string> => {
      const { error } = await supabase.from('bulletin_posts').update({ is_deleted: true }).eq('id', id).eq('author_id', userId);
      if (error) throw error;
      return id;
    },
    onSuccess: (id) => {
      client.removeQueries({ queryKey: bulletinKeys.post(userId, id) });
      client.removeQueries({ queryKey: bulletinKeys.replies(userId, id) });
      return client.invalidateQueries({ queryKey: bulletinKeys.postsRoot(userId) });
    },
  });
}

export interface ReplyInput {
  postId: string;
  content: string;
  /** Antwort auf eine Antwort; die Tiefe wird wie im Web auf 2 begrenzt (die Anzeige legt tiefere Ketten auf eine Ebene). */
  parent: BulletinReply | null;
}

export function useCreateReply() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ postId, content, parent }: ReplyInput): Promise<void> => {
      await assertMayWrite(userId, 'reply');
      const depth = parent ? Math.min(parent.depth + 1, BULLETIN_LIMITS.maxReplyDepth) : 1;
      const { error } = await supabase
        .from('bulletin_replies')
        .insert({ post_id: postId, author_id: userId, parent_reply_id: parent?.id ?? null, content, depth });
      if (error) throw error;
    },
    onSuccess: (_void, { postId }) => {
      void client.invalidateQueries({ queryKey: bulletinKeys.replies(userId, postId) });
      void client.invalidateQueries({ queryKey: bulletinKeys.post(userId, postId) });
      void client.invalidateQueries({ queryKey: bulletinKeys.postsRoot(userId) });
    },
  });
}

export function useDeleteReply() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (reply: BulletinReply): Promise<void> => {
      const { error } = await supabase.from('bulletin_replies').update({ is_deleted: true }).eq('id', reply.id).eq('author_id', userId);
      if (error) throw error;
    },
    onSuccess: (_void, reply) => {
      void client.invalidateQueries({ queryKey: bulletinKeys.replies(userId, reply.postId) });
      void client.invalidateQueries({ queryKey: bulletinKeys.post(userId, reply.postId) });
      void client.invalidateQueries({ queryKey: bulletinKeys.postsRoot(userId) });
    },
  });
}

export interface ReportInput {
  targetType: 'post' | 'reply';
  targetId: string;
  reason: ReportReason;
  details?: string;
}

/** Meldet einen Beitrag oder eine Antwort. Eine zweite Meldung desselben Inhalts lehnt die Datenbank ab (`duplicate`). */
export function useReportContent() {
  const userId = useUserId();
  return useMutation({
    mutationFn: async ({ targetType, targetId, reason, details }: ReportInput): Promise<void> => {
      const { error } = await supabase.from('bulletin_reports').insert({
        reporter_id: userId,
        target_type: targetType,
        target_id: targetId,
        reason,
        details: details?.trim() ? details.trim() : null,
      });
      if (error) {
        if ((error as { code?: string }).code === '23505') throw new BulletinError('duplicate');
        throw error;
      }
    },
  });
}
