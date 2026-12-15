import { z } from 'zod';

/** Schlagworte der Pinnwand (Aufzählung `post_tag` in der Datenbank). */
export const POST_TAGS = ['question', 'shakedown', 'trade', 'trip_planning', 'gear_advice', 'other'] as const;
export type PostTag = (typeof POST_TAGS)[number];

/** Meldegründe (Aufzählung `report_reason` in der Datenbank; die Web-Validierung nennt "off_topic", die Datenbank kennt es nicht). */
export const REPORT_REASONS = ['spam', 'harassment', 'inappropriate_content', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** Grenzen wie in der Web-App (`BULLETIN_CONSTANTS`). */
export const BULLETIN_LIMITS = {
  maxLength: 500,
  warnAt: 450,
  pageSize: 20,
  editWindowMinutes: 15,
  maxReplyDepth: 2,
} as const;

export interface BulletinPost {
  id: string;
  authorId: string;
  authorName: string | null;
  authorAvatar: string | null;
  content: string;
  tag: PostTag | null;
  /** Verknüpfter Inhalt (Packliste, Shakedown, Marktplatz-Artikel), wenn der Beitrag im Web so angelegt wurde. */
  linkedType: string | null;
  linkedId: string | null;
  replyCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface BulletinReply {
  id: string;
  postId: string;
  authorId: string;
  authorName: string | null;
  authorAvatar: string | null;
  parentReplyId: string | null;
  content: string;
  /** 1 = Antwort auf den Beitrag, 2 = Antwort auf eine Antwort (tiefer geht es nicht). */
  depth: number;
  createdAt: string;
  updatedAt: string;
}

export const POST_VIEW_COLUMNS = [
  'id',
  'author_id',
  'content',
  'tag',
  'linked_content_type',
  'linked_content_id',
  'reply_count',
  'created_at',
  'updated_at',
  'author_name',
  'author_avatar',
].join(', ');

export const REPLY_VIEW_COLUMNS = [
  'id',
  'post_id',
  'author_id',
  'parent_reply_id',
  'content',
  'depth',
  'created_at',
  'updated_at',
  'author_name',
  'author_avatar',
].join(', ');

const text = z.string().nullish().transform((value) => value ?? null);

const postSchema = z.object({
  id: z.string(),
  author_id: z.string(),
  content: z.string(),
  tag: text,
  linked_content_type: text,
  linked_content_id: text,
  reply_count: z.number().catch(0),
  created_at: z.string(),
  updated_at: z.string().catch(''),
  author_name: text,
  author_avatar: text,
});

const replySchema = z.object({
  id: z.string(),
  post_id: z.string(),
  author_id: z.string(),
  parent_reply_id: text,
  content: z.string(),
  depth: z.number().catch(1),
  created_at: z.string(),
  updated_at: z.string().catch(''),
  author_name: text,
  author_avatar: text,
});

export function isPostTag(value: unknown): value is PostTag {
  return typeof value === 'string' && (POST_TAGS as readonly string[]).includes(value);
}

export function mapPostRow(row: unknown): BulletinPost | null {
  const parsed = postSchema.safeParse(row);
  if (!parsed.success) return null;
  const r = parsed.data;
  return {
    id: r.id,
    authorId: r.author_id,
    authorName: r.author_name,
    authorAvatar: r.author_avatar,
    content: r.content,
    // Ein Schlagwort, das die App noch nicht kennt, wird ohne Schlagwort gezeigt statt den Beitrag zu verwerfen.
    tag: isPostTag(r.tag) ? r.tag : null,
    linkedType: r.linked_content_type,
    linkedId: r.linked_content_id,
    replyCount: r.reply_count,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function mapPostRows(rows: unknown[]): BulletinPost[] {
  return rows.flatMap((row) => {
    const post = mapPostRow(row);
    return post ? [post] : [];
  });
}

export function mapReplyRow(row: unknown): BulletinReply | null {
  const parsed = replySchema.safeParse(row);
  if (!parsed.success) return null;
  const r = parsed.data;
  return {
    id: r.id,
    postId: r.post_id,
    authorId: r.author_id,
    authorName: r.author_name,
    authorAvatar: r.author_avatar,
    parentReplyId: r.parent_reply_id,
    content: r.content,
    depth: r.depth,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function mapReplyRows(rows: unknown[]): BulletinReply[] {
  return rows.flatMap((row) => {
    const reply = mapReplyRow(row);
    return reply ? [reply] : [];
  });
}

export interface ReplyEntry {
  reply: BulletinReply;
  /** 0 = Antwort auf den Beitrag, 1 = Antwort auf eine Antwort. */
  level: 0 | 1;
}

/**
 * Ordnet die Antworten eines Beitrags für die Anzeige: jede Antwort auf den Beitrag, direkt darunter alle Antworten
 * auf sie (auch tiefer verschachtelte werden auf eine Ebene gelegt), jeweils älteste zuerst. Antworten, deren Elternteil
 * fehlt (gelöscht), bleiben sichtbar und stehen auf der ersten Ebene.
 */
export function arrangeReplies(replies: readonly BulletinReply[]): ReplyEntry[] {
  const byTime = (a: BulletinReply, b: BulletinReply) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
  const byId = new Map(replies.map((reply) => [reply.id, reply]));

  /**
   * Oberste vorhandene Antwort der Kette. Schließt sich die Kette zu einem Kreis (kaputte Daten), gilt die älteste Antwort
   * des Kreises als Wurzel, damit von beiden Seiten dieselbe Wurzel herauskommt und keine Antwort verloren geht.
   */
  function rootOf(reply: BulletinReply): BulletinReply {
    const seen = new Map<string, BulletinReply>([[reply.id, reply]]);
    let current = reply;
    while (current.parentReplyId) {
      const parent = byId.get(current.parentReplyId);
      if (!parent) break;
      if (seen.has(parent.id)) return [...seen.values()].sort(byTime)[0];
      seen.set(parent.id, parent);
      current = parent;
    }
    return current;
  }

  const groups = new Map<string, BulletinReply[]>();
  for (const reply of replies) {
    const root = rootOf(reply);
    if (root.id === reply.id) continue;
    const group = groups.get(root.id) ?? [];
    group.push(reply);
    groups.set(root.id, group);
  }

  const result: ReplyEntry[] = [];
  const roots = replies.filter((reply) => rootOf(reply).id === reply.id).sort(byTime);
  for (const root of roots) {
    result.push({ reply: root, level: 0 });
    for (const child of (groups.get(root.id) ?? []).sort(byTime)) result.push({ reply: child, level: 1 });
  }
  return result;
}

/** Zeichen im Sinne der Datenbank (Code-Punkte, ein Emoji zählt als eines). */
export function characterCount(value: string): number {
  return Array.from(value).length;
}

/** Der Verfasser darf einen Beitrag in den ersten 15 Minuten ändern (die Datenbank prüft es beim Speichern erneut). */
export function canEditPost(post: Pick<BulletinPost, 'authorId' | 'createdAt'>, userId: string, now: Date = new Date()): boolean {
  if (post.authorId !== userId) return false;
  const created = new Date(post.createdAt).getTime();
  if (Number.isNaN(created)) return false;
  return now.getTime() - created < BULLETIN_LIMITS.editWindowMinutes * 60_000;
}

export type BulletinErrorKind = 'banned' | 'rateLimit' | 'duplicate' | 'editWindowExpired';

/** Erwartbare Ablehnungen beim Schreiben; der Screen übersetzt `kind` in einen Text. */
export class BulletinError extends Error {
  constructor(
    public readonly kind: BulletinErrorKind,
    message: string = kind,
  ) {
    super(message);
    this.name = 'BulletinError';
  }
}
