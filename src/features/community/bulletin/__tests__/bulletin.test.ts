import { bulletinPost, bulletinReply, postRow, replyRow } from '@/test/community-fixtures';

import { arrangeReplies, BulletinError, canEditPost, characterCount, isPostTag, mapPostRow, mapPostRows, mapReplyRow, mapReplyRows } from '../bulletin';

describe('mapPostRow', () => {
  it('liest eine Zeile der View in einen Beitrag', () => {
    expect(mapPostRow(postRow({ reply_count: 3, linked_content_type: 'loadout', linked_content_id: 'l1' }))).toEqual({
      id: 'p1',
      authorId: 'u2',
      authorName: 'Mira Berg',
      authorAvatar: null,
      content: 'Welche Isomatte nehmt ihr für den Winter?',
      tag: 'question',
      linkedType: 'loadout',
      linkedId: 'l1',
      replyCount: 3,
      createdAt: '2026-12-15T10:00:00Z',
      updatedAt: '2026-12-15T10:00:00Z',
    });
  });

  it('zeigt einen Beitrag mit unbekanntem Schlagwort ohne Schlagwort, statt ihn zu verwerfen', () => {
    expect(mapPostRow(postRow({ tag: 'neu_im_web' }))?.tag).toBeNull();
    expect(mapPostRow(postRow({ tag: null }))?.tag).toBeNull();
  });

  it('kommt mit fehlendem Namen, Zähler und Änderungszeit zurecht', () => {
    const post = mapPostRow(postRow({ author_name: null, reply_count: null, updated_at: undefined }));
    expect(post?.authorName).toBeNull();
    expect(post?.replyCount).toBe(0);
    expect(post?.updatedAt).toBe('');
  });

  it('verwirft Zeilen ohne Pflichtfelder', () => {
    expect(mapPostRow({ id: 'x' })).toBeNull();
    expect(mapPostRow(null)).toBeNull();
    expect(mapPostRows([postRow(), { kaputt: true }, postRow({ id: 'p2' })]).map((post) => post.id)).toEqual(['p1', 'p2']);
  });
});

describe('mapReplyRow', () => {
  it('liest eine Antwort samt Tiefe und Elternteil', () => {
    expect(mapReplyRow(replyRow({ parent_reply_id: 'r0', depth: 2 }))).toMatchObject({ id: 'r1', postId: 'p1', parentReplyId: 'r0', depth: 2, authorName: 'Jonas Fels' });
  });

  it('nimmt Tiefe 1 an, wenn die Spalte fehlt, und überspringt unlesbare Zeilen', () => {
    expect(mapReplyRow(replyRow({ depth: null }))?.depth).toBe(1);
    expect(mapReplyRows([replyRow(), { kaputt: true }])).toHaveLength(1);
  });
});

describe('isPostTag', () => {
  it('erkennt die Schlagworte der Datenbank', () => {
    expect(isPostTag('gear_advice')).toBe(true);
    expect(isPostTag('Gear advice')).toBe(false);
    expect(isPostTag(undefined)).toBe(false);
  });
});

describe('arrangeReplies', () => {
  const ids = (replies: ReturnType<typeof bulletinReply>[]) => arrangeReplies(replies).map((entry) => `${entry.level}:${entry.reply.id}`);

  it('ordnet Antworten auf den Beitrag nach Zeit, jede mit ihren Antworten direkt darunter', () => {
    const replies = [
      bulletinReply({ id: 'b', createdAt: '2026-12-15T11:00:00Z' }),
      bulletinReply({ id: 'a', createdAt: '2026-12-15T10:00:00Z' }),
      bulletinReply({ id: 'a2', parentReplyId: 'a', depth: 2, createdAt: '2026-12-15T12:00:00Z' }),
      bulletinReply({ id: 'a1', parentReplyId: 'a', depth: 2, createdAt: '2026-12-15T10:30:00Z' }),
    ];
    expect(ids(replies)).toEqual(['0:a', '1:a1', '1:a2', '0:b']);
  });

  it('legt tiefere Ketten auf die zweite Ebene, statt Antworten zu verlieren', () => {
    const replies = [
      bulletinReply({ id: 'a', createdAt: '2026-12-15T10:00:00Z' }),
      bulletinReply({ id: 'b', parentReplyId: 'a', depth: 2, createdAt: '2026-12-15T10:10:00Z' }),
      // Das Web erlaubt Antworten auf eine Antwort der zweiten Ebene (Tiefe bleibt 2).
      bulletinReply({ id: 'c', parentReplyId: 'b', depth: 2, createdAt: '2026-12-15T10:20:00Z' }),
    ];
    expect(ids(replies)).toEqual(['0:a', '1:b', '1:c']);
  });

  it('zeigt eine Antwort, deren Elternteil gelöscht wurde, auf der ersten Ebene', () => {
    expect(ids([bulletinReply({ id: 'x', parentReplyId: 'geloescht', depth: 2 })])).toEqual(['0:x']);
  });

  it('bricht einen Kreis in den Daten ab, ohne sich aufzuhängen oder Antworten zu verlieren', () => {
    const replies = [
      bulletinReply({ id: 'a', parentReplyId: 'b', createdAt: '2026-12-15T10:00:00Z' }),
      bulletinReply({ id: 'b', parentReplyId: 'a', createdAt: '2026-12-15T10:05:00Z' }),
    ];
    // Die älteste Antwort des Kreises wird Wurzel, die andere hängt darunter.
    expect(ids(replies)).toEqual(['0:a', '1:b']);
  });

  it('bleibt bei gleicher Zeit stabil (nach Kennung sortiert) und kommt mit leerer Liste zurecht', () => {
    const same = '2026-12-15T10:00:00Z';
    expect(ids([bulletinReply({ id: 'z', createdAt: same }), bulletinReply({ id: 'm', createdAt: same })])).toEqual(['0:m', '0:z']);
    expect(arrangeReplies([])).toEqual([]);
  });
});

describe('characterCount', () => {
  it('zählt Zeichen, nicht UTF-16-Einheiten', () => {
    expect(characterCount('Zelt')).toBe(4);
    expect(characterCount('⛺️')).toBe(2);
    expect(characterCount('🏔')).toBe(1);
    expect(characterCount('')).toBe(0);
  });
});

describe('canEditPost', () => {
  const now = new Date('2026-12-15T10:10:00Z');
  const post = bulletinPost({ authorId: 'me', createdAt: '2026-12-15T10:00:00Z' });

  it('erlaubt dem Verfasser die Änderung in den ersten 15 Minuten', () => {
    expect(canEditPost(post, 'me', now)).toBe(true);
    expect(canEditPost(post, 'me', new Date('2026-12-15T10:14:59Z'))).toBe(true);
  });

  it('sperrt nach 15 Minuten und für andere Nutzer', () => {
    expect(canEditPost(post, 'me', new Date('2026-12-15T10:15:00Z'))).toBe(false);
    expect(canEditPost(post, 'other', now)).toBe(false);
  });

  it('sperrt bei unlesbarer Zeit', () => {
    expect(canEditPost({ authorId: 'me', createdAt: 'kaputt' }, 'me', now)).toBe(false);
  });
});

describe('BulletinError', () => {
  it('trägt die Art der Ablehnung', () => {
    const error = new BulletinError('rateLimit');
    expect(error).toBeInstanceOf(Error);
    expect(error.kind).toBe('rateLimit');
    expect(error.name).toBe('BulletinError');
  });
});
