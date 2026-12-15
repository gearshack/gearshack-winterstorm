import type { BulletinPost, BulletinReply } from '@/features/community/bulletin/bulletin';

/** Beitrag der Pinnwand, wie ihn die App nach dem Einlesen kennt. */
export function bulletinPost(overrides: Partial<BulletinPost> = {}): BulletinPost {
  return {
    id: 'p1',
    authorId: 'u2',
    authorName: 'Mira Berg',
    authorAvatar: null,
    content: 'Welche Isomatte nehmt ihr für den Winter?',
    tag: 'question',
    linkedType: null,
    linkedId: null,
    replyCount: 0,
    createdAt: '2026-12-15T10:00:00Z',
    updatedAt: '2026-12-15T10:00:00Z',
    ...overrides,
  };
}

/** Antwort unter einem Beitrag. */
export function bulletinReply(overrides: Partial<BulletinReply> = {}): BulletinReply {
  return {
    id: 'r1',
    postId: 'p1',
    authorId: 'u3',
    authorName: 'Jonas Fels',
    authorAvatar: null,
    parentReplyId: null,
    content: 'Ich nehme die Neoair.',
    depth: 1,
    createdAt: '2026-12-15T10:05:00Z',
    updatedAt: '2026-12-15T10:05:00Z',
    ...overrides,
  };
}

/** Zeile aus der View `v_bulletin_posts_with_author`, wie sie von Supabase kommt. */
export function postRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'p1',
    author_id: 'u2',
    content: 'Welche Isomatte nehmt ihr für den Winter?',
    tag: 'question',
    linked_content_type: null,
    linked_content_id: null,
    reply_count: 0,
    created_at: '2026-12-15T10:00:00Z',
    updated_at: '2026-12-15T10:00:00Z',
    author_name: 'Mira Berg',
    author_avatar: null,
    ...overrides,
  };
}

/** Zeile aus der View `v_bulletin_replies_with_author`. */
export function replyRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'r1',
    post_id: 'p1',
    author_id: 'u3',
    parent_reply_id: null,
    content: 'Ich nehme die Neoair.',
    depth: 1,
    created_at: '2026-12-15T10:05:00Z',
    updated_at: '2026-12-15T10:05:00Z',
    author_name: 'Jonas Fels',
    author_avatar: null,
    ...overrides,
  };
}

/** Zeitstempel vor `minutes` Minuten (die Anzeige rechnet mit der echten Uhr). */
export function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}
